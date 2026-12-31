// One immutable base sheet per process. Pixel overrides and display transforms
// never mutate the cached base. Equality uses the complete canonical key.
use crate::core::*;
use image::RgbaImage;
use serde_json::{json, Value};
use std::{
    sync::{Arc, Mutex, OnceLock},
    time::Instant,
};
use wgpu::util::DeviceExt;

struct Device {
    gpu: wgpu::Device,
    queue: wgpu::Queue,
    pipeline: wgpu::ComputePipeline,
    name: String,
}
static GPU: OnceLock<Res<Device>> = OnceLock::new();
type Grade = [i32; 4];

impl Device {
    fn open() -> Res<Self> {
        let instance = wgpu::Instance::default();
        let adapter = pollster::block_on(instance.request_adapter(&Default::default()))
            .ok_or("No GPU adapter")?;
        let name = adapter.get_info().name;
        let (gpu, queue) =
            pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor::default(), None))
                .map_err(err)?;
        let code = gpu.create_shader_module(wgpu::include_wgsl!("finish.wgsl"));
        let pipeline = gpu.create_compute_pipeline(&wgpu::ComputePipelineDescriptor {
            label: Some("Atlas finish"),
            layout: None,
            module: &code,
            entry_point: Some("main"),
            compilation_options: Default::default(),
            cache: None,
        });
        Ok(Self {
            gpu,
            queue,
            pipeline,
            name,
        })
    }
    fn apply(&self, bytes: &mut [u8], controls: Grade) -> Res<()> {
        use wgpu::BufferUsages as U;
        let g = &self.gpu;
        let len = bytes.len() as u64;
        let init = |contents: &[u8], usage| {
            g.create_buffer_init(&wgpu::util::BufferInitDescriptor {
                label: None,
                contents,
                usage,
            })
        };
        let allocate = |usage| {
            g.create_buffer(&wgpu::BufferDescriptor {
                label: None,
                size: len,
                usage,
                mapped_at_creation: false,
            })
        };
        let input = init(bytes, U::STORAGE);
        let output = allocate(U::STORAGE | U::COPY_SRC);
        let params = init(bytemuck::cast_slice(&controls), U::UNIFORM);
        let read = allocate(U::COPY_DST | U::MAP_READ);
        let group = g.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &self.pipeline.get_bind_group_layout(0),
            entries: &[
                wgpu::BindGroupEntry {
                    binding: 0,
                    resource: input.as_entire_binding(),
                },
                wgpu::BindGroupEntry {
                    binding: 1,
                    resource: output.as_entire_binding(),
                },
                wgpu::BindGroupEntry {
                    binding: 2,
                    resource: params.as_entire_binding(),
                },
            ],
        });
        let mut cmd = g.create_command_encoder(&Default::default());
        {
            let mut pass = cmd.begin_compute_pass(&Default::default());
            pass.set_pipeline(&self.pipeline);
            pass.set_bind_group(0, &group, &[]);
            pass.dispatch_workgroups((len as u32).div_ceil(512), 1, 1);
        }
        cmd.copy_buffer_to_buffer(&output, 0, &read, 0, len);
        self.queue.submit([cmd.finish()]);
        let (tx, rx) = std::sync::mpsc::channel();
        read.slice(..).map_async(wgpu::MapMode::Read, move |v| {
            let _ = tx.send(v);
        });
        let _ = g.poll(wgpu::Maintain::Wait);
        rx.recv().map_err(err)?.map_err(err)?;
        bytes.copy_from_slice(&read.slice(..).get_mapped_range());
        read.unmap();
        Ok(())
    }
}
fn gpu(bytes: &mut [u8], controls: Grade) -> Res<String> {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let dev = GPU
            .get_or_init(Device::open)
            .as_ref()
            .map_err(Clone::clone)?;
        dev.apply(bytes, controls)?;
        Ok(dev.name.clone())
    }))
    .unwrap_or_else(|_| Err("GPU unavailable".into()))
}
fn cpu(bytes: &mut [u8], [lift, contrast, steps, mono]: Grade) {
    let threads = std::thread::available_parallelism()
        .map_or(1, usize::from)
        .min(8);
    let batch = bytes.len().div_ceil(threads * 4).max(16384) * 4;
    std::thread::scope(|scope| {
        for chunk in bytes.chunks_mut(batch) {
            scope.spawn(move || {
                for p in chunk.as_chunks_mut::<4>().0 {
                    if p[3] == 0 {
                        continue;
                    }
                    let l = (54 * p[0] as i32 + 183 * p[1] as i32 + 19 * p[2] as i32) / 256;
                    for c in &mut p[..3] {
                        let v = (*c as i32 * (100 - mono) + l * mono) / 100;
                        let t = ((v - 128) * contrast / 100 + 128 + lift).clamp(0, 255);
                        *c = (((t * steps + 127) / 255 * 255 + steps / 2) / steps) as u8;
                    }
                }
            });
        }
    });
}
#[derive(Default)]
struct Cache {
    key: Vec<u8>,
    base: Option<Arc<RgbaImage>>,
    hits: u64,
    misses: u64,
    last: Value,
}
static CACHE: OnceLock<Mutex<Cache>> = OnceLock::new();
fn cache() -> std::sync::MutexGuard<'static, Cache> {
    CACHE
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}
fn controls(p: &Project) -> Grade {
    let w = &p.studio.work;
    [
        w.num("fxLift", 0, -100, 100),
        w.num("fxContrast", 100, 0, 200),
        w.num("fxLevels", 256, 2, 256) - 1,
        w.num("fxMono", 0, 0, 100),
    ]
}
pub fn atlas(p: &Project, season: u32, phase: u32) -> Res<RgbaImage> {
    let now = Instant::now();
    let mut source = p.clone();
    // The map selects atlas slots only. Keep valid dimensions for blueprint export.
    source.cells.fill(false);
    source.studio.work.terrain.clear();
    source.studio.work.bookmarks.clear();
    let edits = if p.studio.on("repair") {
        Default::default()
    } else {
        std::mem::take(&mut source.studio.edits)
    };
    for k in ["fxLift", "fxContrast", "fxLevels", "fxMono", "fxGpu"] {
        source.studio.work.values.remove(k);
    }
    let key = serde_json::to_vec(&(season, phase, &source)).map_err(err)?;
    let cached = {
        let c = cache();
        if key == c.key {
            c.base.clone()
        } else {
            None
        }
    };
    let hit = cached.is_some();
    let raw = match cached {
        Some(v) => v,
        None => Arc::new(source.raw_sheet(season, phase)?),
    };
    let mut sheet = (*raw).clone();
    let n = p.size;
    for (k, tile) in &edits {
        let k = *k as u32;
        if k >= 64 * p.frames {
            continue;
        }
        for (i, c) in tile.iter().enumerate() {
            let i = i as u32;
            sheet.put_pixel(k % 8 * n + i % n, k / 8 * n + i / n, color(*c));
        }
    }
    let grade = controls(p);
    let mut backend = "Original".to_string();
    if grade != [0, 100, 255, 0] {
        if p.studio.work.flag("fxGpu") {
            match gpu(&mut sheet, grade) {
                Ok(name) => backend = name,
                Err(reason) => {
                    cpu(&mut sheet, grade);
                    backend = format!("CPU fallback · {reason}");
                }
            }
        } else {
            cpu(&mut sheet, grade);
            backend = "CPU".into();
        }
    }
    let mut c = cache();
    if hit {
        c.hits += 1
    } else {
        c.misses += 1
    }
    if !hit && key.len() + raw.len() <= 48 * 1024 * 1024 {
        c.key = key;
        c.base = Some(raw);
    }
    c.last = json!({"backend":backend,"ms":now.elapsed().as_secs_f64()*1000.0,"reuse":if hit{(64*p.frames as usize).saturating_sub(edits.len())}else{0}});
    Ok(sheet)
}
pub fn service(p: &Project, a: &Value) -> Res<Value> {
    match a["action"].as_str() {
        Some("clear") => {
            *cache() = Cache::default();
        }
        Some("bench") => {
            let sheet = p.render()?;
            let grade = [16, 120, 11, 25];
            let mut report = vec![];
            for hardware in [false, true] {
                let mut times = vec![];
                let mut name = "CPU".to_string();
                for i in 0..6 {
                    let mut target = sheet.clone();
                    let start = Instant::now();
                    if hardware {
                        match gpu(&mut target, grade) {
                            Ok(label) => name = label,
                            Err(reason) => {
                                name = reason;
                                break;
                            }
                        }
                    } else {
                        cpu(&mut target, grade)
                    }
                    let elapsed = start.elapsed().as_secs_f64() * 1000.;
                    if hardware && i == 0 {
                        let mut expected = sheet.clone();
                        cpu(&mut expected, grade);
                        if target != expected {
                            return Err("GPU output differed from CPU.".into());
                        }
                    }
                    if i > 0 {
                        times.push(elapsed);
                    }
                }
                report.push(json!({"device":name,"samples":times,"gpu":hardware}));
            }
            return Ok(
                json!({"bytes":sheet.len(),"runs":report,"grade":grade,"size":p.size,"frames":p.frames}),
            );
        }
        _ => {}
    }
    let c = cache();
    Ok(
        json!({"hits":c.hits,"misses":c.misses,"bytes":c.key.len()+c.base.as_ref().map_or(0,|b|b.len()),"last":c.last}),
    )
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cached_overrides_are_exact() {
        let mut p = Project::default();
        p.studio.edits.insert(5, vec![0x123456; 256]);
        assert_eq!(p.render().unwrap(), p.raw_sheet(1, 0).unwrap());
        p.cells.fill(true);
        p.studio.edits.remove(&5);
        assert_eq!(p.render().unwrap(), p.raw_sheet(1, 0).unwrap());
    }
    #[test]
    fn alpha_preserved() {
        let mut p = [120, 33, 16, 255, 0, 40, 20, 0];
        cpu(&mut p, [30, 120, 6, 100]);
        assert_eq!(p[0], p[1]);
        assert_eq!(&p[3..], &[255, 0, 40, 20, 0]);
    }
}
