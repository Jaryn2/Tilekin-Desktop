// Desktop controls project lifetime, validation, preview, delivery and all file access.
// The bundled native rasterizer only sees the transferable drawing instructions.
use crate::{core::*, work};
use image::RgbaImage;
use serde_json::{json, Value};
use std::{
    env,
    io::{Read, Write},
    process::{Command, Stdio},
    time::Duration,
};
use wait_timeout::ChildExt;

fn weave(args: &[&str], input: Vec<u8>) -> Res<Vec<u8>> {
    // Installed builds always use the adjacent renderer. Cargo may place test
    // executables under deps/ or build/<crate>/<hash>/out/ depending on version.
    #[cfg(not(test))]
    let path = env::current_exe()
        .map_err(err)?
        .with_file_name(format!("tilekin-weave{}", env::consts::EXE_SUFFIX));
    #[cfg(test)]
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("binaries")
        .join(format!(
            "tilekin-weave-{}{}",
            env!("TAURI_ENV_TARGET_TRIPLE"),
            env::consts::EXE_SUFFIX
        ));
    let mut cmd = Command::new(path);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let mut child = cmd
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| {
            format!("Cannot start the Advanced renderer. Keep it beside Tilekin Studio. {e}")
        })?;
    let mut stdin = child.stdin.take().unwrap();
    let mut stdout = child.stdout.take().unwrap();
    let writer = std::thread::spawn(move || stdin.write_all(&input));
    let reader = std::thread::spawn(move || {
        let mut bytes = vec![];
        stdout.read_to_end(&mut bytes).map(|_| bytes)
    });
    let status = child.wait_timeout(Duration::from_secs(40)).map_err(err)?;
    if status.is_none() {
        let _ = child.kill();
        let _ = child.wait();
    }
    let bytes = reader
        .join()
        .map_err(|_| "Renderer output failed")?
        .map_err(err)?;
    let sent = writer.join().map_err(|_| "Renderer input failed")?;
    if !status
        .ok_or("Rendering took too long. Try fewer frames.")?
        .success()
    {
        let mut note = String::new();
        child
            .stderr
            .take()
            .unwrap()
            .read_to_string(&mut note)
            .map_err(err)?;
        return Err(format!("Check Advanced artwork. {}", note.trim()));
    }
    sent.map_err(err)?;
    Ok(bytes)
}
pub fn select(p: &Project, mode: &str, index: usize) -> Res<Project> {
    if mode == "convert" {
        let mut q = p.clone();
        if !p.studio.work.advanced.is_null() {
            return Ok(q);
        }
        if p.studio.get("catalog") > 0 {
            let id = p.studio.get("catalog") as usize - 1;
            let native = if id < 104 {
                select(p, "preset", id)?
            } else {
                select(p, "kit", id - 104)?
            };
            q.studio.work.advanced = native.studio.work.advanced;
            q.studio.effects.remove("catalog");
        } else {
            let mut b = work::blueprint(p)["blueprint"].take();
            if b["parts"][0]["classic"] == true {
                // Keep the Classic grades editable. Forge normally bakes them into each ramp.
                let mut raw = p.clone();
                for i in 0..5 {
                    for key in ["hue", "sat", "dark"] {
                        raw.studio.work.values.remove(&format!("ink{i}{key}"));
                    }
                }
                let mut parts = crate::forge::unity_parts(&raw);
                for (part, i) in parts.iter_mut().zip([3, 0, 1, 2]) {
                    let grade = |key: &str| {
                        p.studio.work.v(&format!("ink{i}{key}"), 0)
                            + p.studio.work.v(&format!("ink4{key}"), 0)
                    };
                    if p.preset == 6 {
                        // The violet preset has a built-in color offset.
                        part["colors"] = b["parts"][[1, 2, 3, 0][i]]["colors"].clone();
                    } else {
                        part["hue"] = json!(grade("hue"));
                        part["saturation"] = json!(grade("sat"));
                        part["brightness"] = json!(-grade("dark"));
                    }
                }
                b["parts"] = json!(parts);
            } else if !p.source.is_empty() || p.studio.work.flag("recipe") {
                b["parts"].as_array_mut().unwrap().truncate(1);
            } else {
                return Err("Select a starting set or draw a tile to edit its layers.".into());
            }
            let d: Value = serde_json::from_slice(&weave(
                &["normalize"],
                serde_json::to_vec(&b).map_err(err)?,
            )?)
            .map_err(err)?;
            q.studio.work.advanced = capture(&d);
        }
        q.legacy = None;
        q.source.clear();
        q.studio.work.values.remove("recipe");
        q.studio.work.values.remove("classic");
        q.transparent = false;
        return Ok(q);
    }
    let n = match mode {
        "preset" if index < 104 => index,
        "kit" if index < 962 => index,
        "template" if index < 8 => index,
        "blank" => p.size as usize,
        _ => return Err("Choose an available starting set.".into()),
    };
    let mut b: Value =
        serde_json::from_slice(&weave(&[mode, &n.to_string()], vec![])?).map_err(err)?;
    b["size"] = json!(p.size);
    let mut q = Project::read(json!({"blueprint":b}))?;
    q.legacy = None;
    q.w = p.w;
    q.h = p.h;
    q.cells.clone_from(&p.cells);
    let a = &mut q.studio.work;
    a.advanced["origin"] = json!(format!("{mode}-{index}"));
    q.studio.notes.clone_from(&p.studio.notes);
    a.terrain.clone_from(&p.studio.work.terrain);
    a.bookmarks.clone_from(&p.studio.work.bookmarks);
    a.meta.clone_from(&p.studio.work.meta);
    for (k, v) in &p.studio.work.values {
        if [
            "cx",
            "cy",
            "span",
            "worldSeed",
            "roads",
            "roadGap",
            "summit",
            "river",
            "biome",
            "continent",
            "sea",
            "towns",
            "island",
            "houseSeed",
            "roofInk",
            "wallInk",
            "houseWidth",
            "roof",
            "floors",
            "door",
            "facade",
            "windowGap",
            "lit",
            "editable",
            "includeMaps",
            "fxLift",
            "fxContrast",
            "fxLevels",
            "fxMono",
            "fxGpu",
        ]
        .contains(&k.as_str())
        {
            a.values.insert(k.clone(), *v);
        }
    }
    Ok(q)
}
const EXTRA:&str="biome style parts library single relief temperature darkness limit seamless elevation randomFill originalMotion effect direction amplitude ppu sourceFrames";
pub fn capture(d: &Value) -> Value {
    let mut a = json!({});
    for k in EXTRA.split_whitespace() {
        if !d[k].is_null() {
            a[k] = d[k].clone()
        }
    }
    if !a["library"].is_array() {
        a["library"] = json!([]);
    }
    let t = &d["tools"];
    a["tools"] = json!({});
    for k in "mix second detail outline ink gust locks".split_whitespace() {
        if !t[k].is_null() {
            a["tools"][k] = t[k].clone()
        }
    }
    a
}
pub fn overlay(p: &Project, b: &mut Value) {
    let a = &p.studio.work.advanced;
    if a.is_null() {
        return;
    }
    for k in EXTRA.split_whitespace() {
        if !a[k].is_null() && k != "sourceFrames" {
            b[k] = a[k].clone()
        }
    }
    if p.transparent {
        for part in b["parts"].as_array_mut().unwrap() {
            if part["type"] == 0 {
                part["visible"] = json!(false)
            }
        }
    }
    if p.studio.order.is_empty() {
        b["sourceFrames"] = json!(0);
        b["order"] = json!([])
    } else if let Some(n) = a["sourceFrames"].as_u64() {
        b["sourceFrames"] = json!(n.max(b["sourceFrames"].as_u64().unwrap_or(1)))
    }
    if p.studio.look.is_none() {
        b["look"] = json!({"enabled":false})
    }
    if let Some(t) = a["tools"].as_object() {
        for (k, v) in t {
            // Older Desktop files also saved the initial delivery and timing defaults here.
            let current = match k.as_str() {
                "threshold" => p.studio.work.values.contains_key("cutoff"),
                "chance" => p.studio.effects.contains_key("active"),
                "lighting" | "split" | "propTop" | "propFlip" | "manifest" => {
                    p.studio.work.values.contains_key(k)
                }
                _ => false,
            };
            if !current {
                b["tools"][k] = v.clone()
            }
        }
    }
    b["tools"]["platform"]["enabled"] = json!(
        p.view == "platform"
            && !p.studio.on("disableShape")
            && [
                "slope",
                "ladder",
                "thickness",
                "vines",
                "roots",
                "overhang",
                "underside",
                "floating",
                "wallWidth",
                "ends",
                "cracks"
            ]
            .iter()
            .any(|k| p.studio.get(k) != 0)
    );
    for (j, link) in b["tools"]["links"]
        .as_array_mut()
        .unwrap()
        .iter_mut()
        .enumerate()
    {
        link["cell"] = json!(j)
    }
    for (i, id) in p.studio.order.iter().enumerate() {
        if *id < 0 {
            b["edits"]
                .as_array_mut()
                .unwrap()
                .insert(0, json!({"size":1,"pixels":[-1],"frame":i,"cell":-1}))
        }
    }
}
impl Project {
    pub fn render(&self) -> Res<RgbaImage> {
        self.render_light(1, 0)
    }
    pub fn render_light(&self, season: u32, phase: u32) -> Res<RgbaImage> {
        crate::render::atlas(self, season, phase)
    }
    pub(crate) fn raw_sheet(&self, season: u32, phase: u32) -> Res<RgbaImage> {
        let w = &self.studio.work;
        if w.advanced.is_null() {
            return Ok(self.atlas());
        }
        let mut bundle = work::blueprint(self);
        let b = &mut bundle["blueprint"];
        b["library"] = json!([]);
        let raw = weave(
            &[
                "render",
                &season.min(3).to_string(),
                &phase.min(3).to_string(),
            ],
            serde_json::to_vec(&b).map_err(err)?,
        )?;
        let n = self.size;
        let mut img = RgbaImage::from_raw(n * 8, n * 8 * self.frames, raw)
            .ok_or("Unexpected Advanced sheet size.")?;
        // Apply only Desktop extensions. Layer colors, drawing masks and grades are already baked.
        let mut post = self.clone();
        let s = &mut post.studio;
        s.look = None;
        s.palette.clear();
        s.effects.retain(|k, _| {
            matches!(
                k.as_str(),
                "dots"
                    | "depth"
                    | "border"
                    | "tint"
                    | "mix"
                    | "join"
                    | "rain"
                    | "snow"
                    | "sparks"
                    | "moss"
                    | "growth"
                    | "corruption"
                    | "ambient"
                    | "density"
                    | "wind"
                    | "ambientColor"
                    | "wet"
                    | "glow"
                    | "glowInk"
                    | "warmth"
                    | "bricks"
                    | "round"
            )
        });
        if self.studio.on("disableShape") {
            s.effects.remove("round");
            s.effects.remove("bricks");
        }
        if self.view != "platform" || self.studio.on("disableShape") {
            if let Some(v) = self.studio.effects.get("cracks") {
                s.effects.insert("cracks".into(), *v);
            }
        }
        // Mask and explicit edits must win over any Desktop-only motion track.
        s.edits.clear();
        s.work.grades.clear();
        s.work.links.clear();

        if self.grain != 0 || self.shadow != 0 || self.outline != 0 || self.rim != 0 {
            let ms = masks();
            for (x, y, c) in img.enumerate_pixels_mut() {
                let k = (y / n % 8 * 8 + x / n) as usize;
                if c[3] == 0 || k >= 56 {
                    continue;
                }
                let (u, v) = (x % n, y % n);
                let mask = *ms.get(k).unwrap_or(&255);
                let d = [v, n - 1 - u, n - 1 - v, u]
                    .into_iter()
                    .enumerate()
                    .filter(|(i, _)| mask & (1 << (2 * i)) == 0)
                    .map(|(_, a)| a)
                    .min()
                    .unwrap_or(n);
                let grain = ((hash(u, v, self.seed) % 101) as i32 - 50) * self.grain / 100;
                let edge = if d == 0 {
                    -2 * self.outline
                } else if d <= n / 8 {
                    self.rim
                } else {
                    0
                };
                *c = shift(
                    *c,
                    grain + edge - self.shadow * (n / 3).saturating_sub(d) as i32 / (n / 3) as i32,
                )
            }
        }
        if !post.studio.effects.is_empty() || !post.studio.layers.is_empty() {
            post.finish(&mut img)
        }
        post.studio.edits.clone_from(&self.studio.edits);
        post.studio.work.finish(&post, &mut img);
        for (index, art) in &self.studio.edits {
            let k = *index as u32;
            if k >= 64 * self.frames {
                continue;
            }
            for (i, c) in art.iter().enumerate() {
                let i = i as u32;
                img.put_pixel(k % 8 * n + i % n, k / 8 * n + i / n, color(*c));
            }
        }
        Ok(img)
    }
}
