use crate::{core::*, studio::rgb};
use image::{Rgba, RgbaImage};
use serde_json::{json, Value};
pub const NAMES: [&str; 4] = ["Height", "Normal", "Emission", "Occlusion"];
pub fn light(p: &Project, atlas: &RgbaImage, which: usize) -> RgbaImage {
    let w = &p.studio.work;
    let n = p.size;
    let contrast = w.num("height", 100, 1, 300) as f32 / 100.;
    let strength = w.num("normal", 6, 1, 32) as f32;
    let threshold = w.num("cutoff", 180, 0, 255) as f32;
    let dir = if w.flag("invert") { 1. } else { -1. };
    let mut out = RgbaImage::new(atlas.width(), atlas.height());
    for (x, y, pixel) in out.enumerate_pixels_mut() {
        let c = atlas.get_pixel(x, y);
        if c[3] == 0 {
            continue;
        }
        let lum = |dx: i32, dy: i32| {
            let off =
                |k: u32, d: i32| k / n * n + (k as i32 % n as i32 + d).rem_euclid(n as i32) as u32;
            let c = atlas.get_pixel(off(x, dx), off(y, dy));
            if c[3] == 0 {
                0.
            } else {
                (((c[0] as f32 * 0.299 + c[1] as f32 * 0.587 + c[2] as f32 * 0.114) - 128.)
                    * contrast
                    + 128.)
                    .clamp(0., 255.)
            }
        };
        let h = lum(0, 0);
        let mono = |v: f32| Rgba([v as u8, v as u8, v as u8, c[3]]);
        *pixel = match which {
            0 => mono(h),
            1 => {
                let dx = (lum(-1, 0) - lum(1, 0)) * strength / 255.;
                let dy = (lum(0, -1) - lum(0, 1)) * strength * dir / 255.;
                let r = 127. / (dx * dx + dy * dy + 1.).sqrt();
                Rgba([
                    (128. + dx * r) as u8,
                    (128. + dy * r) as u8,
                    (128. + r) as u8,
                    c[3],
                ])
            }
            2 => {
                if h >= threshold {
                    *c
                } else {
                    mono(0.)
                }
            }
            _ => {
                let shadow = [lum(-1, 0), lum(1, 0), lum(0, -1), lum(0, 1)]
                    .into_iter()
                    .map(|d| (d - h).max(0.))
                    .sum::<f32>();
                mono((255. - shadow * 0.8).max(0.))
            }
        }
    }
    out
}
pub fn variant(p: &Project, id: u32) -> Project {
    let mut q = p.clone();
    let w = &p.studio.work;
    let seed = w.v("batchSeed", 28) as u32;
    let offset = |index: u32, r: i32| (hash(id, index, seed) % (2 * r as u32 + 1)) as i32 - r;
    if !w.flag("keepColor") {
        q.hue = (q.hue + offset(0, w.num("hueRange", 30, 0, 180)) + 180).rem_euclid(360) - 180;
        q.brightness = (q.brightness + offset(1, w.num("lightRange", 20, 0, 100))).clamp(-100, 100);
    }
    q.grain = (q.grain + offset(2, w.num("grainRange", 25, 0, 100))).clamp(0, 100);
    if !w.flag("keepSeed") {
        q.seed = hash(id, 3, seed)
    }
    q
}
pub fn batch(p: &Project) -> Res<Value> {
    let mut q = p.clone();
    q.frames = 1;
    let n = q.size;
    let tiles:Vec<_>=(0..p.studio.work.num("count",12,2,36)as u32).map(|i|{
 let v=variant(&q,i);let a=v.render()?;
 let mut tile=RgbaImage::new(n*3,n*3);
 for(j,k)in [28u32,30,7,124,255,199,112,225,193].iter().enumerate(){
 let k=table(8)[*k as usize]as u32;
 let s=image::imageops::crop_imm(&a,k%8*n,k/8*n,n,n).to_image();
 image::imageops::replace(&mut tile,&s,(j%3)as i64*n as i64,(j/3)as i64*n as i64);
 }
 Ok(json!({"image":enc(&tile),"seed":v.seed,"grain":v.grain,"brightness":v.brightness,"hue":v.hue}))
 }).collect::<Res<_>>()?;
    Ok(json!(tiles))
}
pub fn reference(args: &Value) -> Res<Value> {
    let samples: Vec<i32> = serde_json::from_value(args["pixels"].clone()).map_err(err)?;
    let n = args["size"].as_u64().unwrap_or(0) as usize;
    if !(2..=256).contains(&n) || samples.len() != n * n {
        return Err("Choose a small square sample.".into());
    }
    let mut colors = std::collections::BTreeMap::<i32, [u32; 4]>::new();
    let mut total = 0;
    let mut sum = 0f64;
    let mut variance = 0f64;
    let mut edges = 0;
    let mut comparisons = 0;
    let light = |v: i32| {
        let c = color(v);
        0.299 * c[0] as f64 + 0.587 * c[1] as f64 + 0.114 * c[2] as f64
    };
    for (i, &v) in samples.iter().enumerate() {
        if !(0..=0xffffff).contains(&v) {
            continue;
        }
        let a = colors.entry(v & 0xe0e0e0).or_default();
        a[3] += 1;
        total += 1;
        for (k, item) in a.iter_mut().enumerate().take(3) {
            *item += color(v)[k] as u32
        }
        let l = light(v);
        sum += l;
        variance += l * l;
        for j in [if i % n > 0 { Some(i - 1) } else { None }, i.checked_sub(n)]
            .into_iter()
            .flatten()
        {
            if samples[j] >= 0 {
                comparisons += 1;
                if (light(samples[j]) - l).abs() > 30. {
                    edges += 1
                }
            }
        }
    }
    if total == 0 {
        return Err("This selection has no visible pixels.".into());
    }
    let mut bins: Vec<_> = colors.values().copied().collect();
    bins.sort_by_key(|v| std::cmp::Reverse(v[3]));
    let mut palette: Vec<_> = bins
        .iter()
        .take(args["count"].as_u64().unwrap_or(6).clamp(2, 16) as usize)
        .map(|a| {
            rgb(Rgba([
                (a[0] / a[3]) as u8,
                (a[1] / a[3]) as u8,
                (a[2] / a[3]) as u8,
                255,
            ]))
        })
        .collect();
    let primary = palette[0];
    palette.sort_by_key(|v| light(*v) as i32);
    let avg = sum / total as f64;
    Ok(
        json!({"primary":primary,"palette":palette,"light":avg.round(),"contrast":(variance/total as f64-avg*avg).max(0.).sqrt().round(),"edges":edges*100/comparisons.max(1)}),
    )
}
#[test]
fn lighting_and_matching() {
    let p = Project::default();
    let mut img = RgbaImage::from_pixel(32, 16, color(0x999999));
    img.put_pixel(16, 0, color(0xffffff));
    assert_eq!(light(&p, &img, 1)[(15, 0)], Rgba([128, 128, 255, 255]));
    assert_eq!(light(&p, &img, 2)[(16, 0)], color(0xffffff));
    assert_eq!(
        reference(&json!({"size":2,"pixels":[-1,0,0,0xffffff]})).unwrap()["primary"],
        0
    );
    assert!(reference(&json!({"size":2,"pixels":[-1,-1,-1,-1]})).is_err());
    assert_eq!(variant(&p, 4).seed, variant(&p, 4).seed);
}
