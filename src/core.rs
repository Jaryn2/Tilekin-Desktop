use base64::{engine::general_purpose::STANDARD, Engine};
use image::{
    codecs::png::{CompressionType, FilterType, PngEncoder},
    ExtendedColorType, ImageEncoder,
};
use image::{Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
pub type Res<T> = Result<T, String>;
pub fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
pub const LIB: &str = include_str!("../ui/library.json");
macro_rules! refs{($($n:literal),*)=>{[$(include_bytes!(concat!("../art/",$n,".png")) as &[u8]),*]}}
pub const ART: [&[u8]; 12] = refs!(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Project {
    pub schema: u8,
    pub name: String,
    pub preset: usize,
    pub size: u32,
    pub seed: u32,
    pub view: String,
    pub w: usize,
    pub h: usize,
    pub cells: Vec<bool>,
    pub hue: i32,
    pub brightness: i32,
    pub saturation: i32,
    pub contrast: i32,
    pub grain: i32,
    pub rim: i32,
    pub outline: i32,
    pub shadow: i32,
    pub rules: u8,
    pub frames: u32,
    pub fps: u32,
    pub ping: bool,
    pub random: bool,
    pub spread: u32,
    pub source: Vec<i32>,
    pub ink: i32,
    pub ground: i32,
    pub transparent: bool,
    pub legacy: Option<Value>,
}
impl Default for Project {
    fn default() -> Self {
        Self {
            schema: 1,
            name: "Clover Cay".into(),
            preset: 0,
            size: 16,
            seed: 104,
            view: "terrain".into(),
            w: 12,
            h: 9,
            cells: serde_json::from_value(
                serde_json::from_str::<Value>(LIB).unwrap()["maps"][0].clone(),
            )
            .unwrap(),
            hue: 0,
            brightness: 0,
            saturation: 0,
            contrast: 0,
            grain: 0,
            rim: 0,
            outline: 0,
            shadow: 0,
            rules: 8,
            frames: 4,
            fps: 6,
            ping: false,
            random: true,
            spread: 12,
            source: vec![],
            ink: 0x78bc51,
            ground: 0x239dbf,
            transparent: false,
            legacy: None,
        }
    }
}
pub fn hash(x: u32, y: u32, seed: u32) -> u32 {
    let mut h =
        x.wrapping_mul(0x9e3779b1) ^ y.wrapping_mul(0x85ebca77) ^ seed.wrapping_mul(0xc2b2ae3d);
    h = (h ^ (h >> 16)).wrapping_mul(0x7feb352d);
    h = (h ^ (h >> 15)).wrapping_mul(0x846ca68b);
    (h ^ (h >> 16)) & 0x7fffffff
}
pub fn canonical(mut m: u8) -> u8 {
    for i in [0, 2, 4, 6] {
        let sides = 1 << i | 1 << ((i + 2) % 8);
        if m & sides != sides {
            m &= !(2 << i)
        }
    }
    m
}
pub fn masks() -> Vec<u8> {
    (0..=255).filter(|&m| canonical(m) == m).collect()
}
pub fn table(rules: u8) -> Vec<usize> {
    let ms = masks();
    (0..=255)
        .map(|i| {
            if rules == 0 {
                46
            } else {
                ms.binary_search(&canonical(if rules == 4 { i & 85 } else { i }))
                    .unwrap()
            }
        })
        .collect()
}
pub fn png(img: &RgbaImage) -> Vec<u8> {
    let mut bytes = Vec::new();
    // Repeated pixel colors compress well without smoothing or predictive filters.
    PngEncoder::new_with_quality(&mut bytes, CompressionType::Level(3), FilterType::NoFilter)
        .write_image(
            img.as_raw(),
            img.width(),
            img.height(),
            ExtendedColorType::Rgba8,
        )
        .expect("encoding an in-memory RGBA buffer");
    bytes
}
pub fn enc(img: &RgbaImage) -> String {
    STANDARD.encode(png(img))
}
fn color(rgb: i32) -> Rgba<u8> {
    if rgb < 0 {
        Rgba([0; 4])
    } else {
        Rgba([(rgb >> 16) as u8, (rgb >> 8) as u8, rgb as u8, 255])
    }
}
fn shift(mut c: Rgba<u8>, v: i32) -> Rgba<u8> {
    for j in 0..3 {
        c[j] = (c[j] as i32 + v).clamp(0, 255) as u8
    }
    c
}
fn grade(mut c: Rgba<u8>, p: &Project) -> Rgba<u8> {
    if p.hue == 0 && p.saturation == 0 && p.contrast == 0 && p.brightness == 0 {
        return c;
    }
    let [r, g, b, _] = c.0.map(|x| x as f32);
    let l = 0.299 * r + 0.587 * g + 0.114 * b;
    let (sn, cs) = (p.hue as f32).to_radians().sin_cos();
    let a = (1. + p.saturation as f32 / 100.) * cs;
    let s = (1. + p.saturation as f32 / 100.) * sn / 1.732;
    for (i, (v, d)) in [(r, b - g), (g, r - b), (b, g - r)].iter().enumerate() {
        c[i] = ((l + (v - l) * a + d * s - 128.) * (1. + p.contrast as f32 / 100.)
            + 128.
            + p.brightness as f32 * 2.55)
            .round()
            .clamp(0., 255.) as u8
    }
    c
}
impl Project {
    pub fn validate(&self) -> Res<()> {
        if self.schema != 1 {
            return Err("This project requires a different Tilekin version.".into());
        }
        if self.name.trim().is_empty()
            || self.name.len() > 180
            || self.name.chars().any(char::is_control)
        {
            return Err("Use a short project name on one line.".into());
        }
        if ![8, 16, 24, 32, 48, 64].contains(&self.size)
            || self.preset > 12
            || !["terrain", "platform", "iso"].contains(&self.view.as_str())
            || !(1..=128).contains(&self.w)
            || !(1..=128).contains(&self.h)
            || self.cells.len() != self.w * self.h
        {
            return Err("Check the tile size, map dimensions and terrain type.".into());
        }
        if !self.source.is_empty() && self.source.len() != self.size.pow(2) as usize {
            return Err("The source tile dimensions do not match.".into());
        }
        if self
            .source
            .iter()
            .chain([&self.ink, &self.ground])
            .any(|&v| !(-1..=16777215).contains(&v))
            || !(-180..=180).contains(&self.hue)
            || [self.brightness, self.saturation, self.contrast]
                .iter()
                .any(|x| !(-100..=100).contains(x))
            || [self.grain, self.shadow, self.rim, self.outline]
                .iter()
                .any(|x| !(0..=100).contains(x))
            || ![0, 4, 8].contains(&self.rules)
            || !(1..=8).contains(&self.frames)
            || !(1..=30).contains(&self.fps)
            || self.spread > 75
        {
            return Err("Check color, animation and rule settings.".into());
        }
        Ok(())
    }
    pub fn read(v: Value) -> Res<Self> {
        let p: Self = if let Some(d) = v.get("blueprint") {
            if !d.is_object() || !d["parts"].is_array() || !d["size"].is_u64() {
                return Err("This JSON does not contain a Tilekin Unity terrain blueprint.".into());
            }
            let num = |k: &str, f: i64| d[k].as_i64().unwrap_or(f);
            let mut p = Self {
                name: d["title"]
                    .as_str()
                    .unwrap_or("Imported terrain")
                    .to_string(),
                ..Default::default()
            };
            p.size = num("size", 16).try_into().map_err(err)?;
            p.seed = num("seed", 104) as u32;
            p.preset = num("biome", 0).rem_euclid(12) as usize;
            p.view = match num("view", 0) {
                1 => "platform",
                2 => "iso",
                _ => "terrain",
            }
            .into();
            p.fps = num("fps", 6).clamp(1, 30) as u32;
            p.frames = if d["animate"] == true {
                num("frames", 4).clamp(1, 8) as u32
            } else {
                1
            };
            p.ping = d["pingPong"] == true;
            p.hue = num("hue", 0).clamp(-180, 180) as i32;
            p.saturation = num("saturation", 0).clamp(-100, 100) as i32;
            p.brightness = num("brightness", 0)
                .saturating_sub(num("darkness", 0))
                .clamp(-100, 100) as i32;
            if let Ok(cells) = serde_json::from_value::<Vec<bool>>(v["map"]["paint"].clone()) {
                if cells.len() == 108 {
                    p.cells = cells
                }
            }
            if let Some(parts) = d["parts"].as_array() {
                for part in parts {
                    // Unity stores the input on PartType.Surface. Base is background art.
                    if part["type"] == 1 && part["art"]["size"] == p.size {
                        if let Ok(buf) =
                            serde_json::from_value::<Vec<i32>>(part["art"]["pixels"].clone())
                        {
                            if buf.len() == p.size as usize * p.size as usize {
                                p.source = buf
                            }
                        }
                    }
                }
            }
            p.legacy = Some(v);
            p
        } else {
            if ["schema", "name", "cells", "w", "h", "size", "preset"]
                .iter()
                .any(|key| v.get(*key).is_none())
            {
                return Err("Choose a .tilekin file or Tilekin Unity design JSON.".into());
            }
            serde_json::from_value(v).map_err(err)?
        };
        p.validate()?;
        Ok(p)
    }
    pub fn timeline(&self) -> Vec<u32> {
        let mut t: Vec<_> = (0..self.frames).collect();
        if self.ping {
            t.extend((1..self.frames.saturating_sub(1)).rev())
        }
        t
    }
    pub fn indices(&self) -> Vec<usize> {
        let lut = table(self.rules);
        self.cells
            .iter()
            .enumerate()
            .map(|(i, &on)| {
                let (x, y) = ((i % self.w) as i32, (i / self.w) as i32);
                let h = hash(x as u32, (self.h - 1 - y as usize) as u32, self.seed) as usize;
                if !on {
                    return 56 + h % 8;
                }
                let mut m = 0;
                for (j, (dx, dy)) in [
                    (0, -1),
                    (1, -1),
                    (1, 0),
                    (1, 1),
                    (0, 1),
                    (-1, 1),
                    (-1, 0),
                    (-1, -1),
                ]
                .iter()
                .enumerate()
                {
                    let (a, b) = ((x + dx) as usize, (y + dy) as usize);
                    if a < self.w && b < self.h && self.cells[a + b * self.w] {
                        m |= 1 << j
                    }
                }
                if lut[m] == 46 {
                    46 + h % 10
                } else {
                    lut[m]
                }
            })
            .collect()
    }
    pub fn atlas(&self) -> RgbaImage {
        let n = self.size;
        let ms = masks();
        let custom = self.preset == 12 || !self.source.is_empty();
        let img = image::load_from_memory(ART[self.preset.min(11)])
            .unwrap()
            .into_rgba8();
        let mut out = RgbaImage::new(8 * n, 8 * n * self.frames);
        for f in 0..self.frames {
            for k in 0..64u32 {
                let mask = *ms.get(k as usize).unwrap_or(&255);
                for yy in 0..n {
                    for xx in 0..n {
                        let (x, y) = if self.view == "iso" {
                            let a = xx as i32 + yy as i32 - n as i32 / 2;
                            let b = yy as i32 - xx as i32 + n as i32 / 2;
                            if a < 0 || b < 0 || a >= n as i32 || b >= n as i32 {
                                continue;
                            }
                            (a as u32, b as u32)
                        } else {
                            (xx, yy)
                        };
                        let pixel = |i: u32| {
                            *img.get_pixel(
                                i % 8 * 16 + x * 16 / n,
                                (i / 8) * 16 + y * 16 / n + (f % (img.height() / 128)) * 128,
                            )
                        };
                        let rnd = hash(x, y, self.seed);
                        let bg = if self.transparent {
                            color(-1)
                        } else if custom {
                            shift(
                                color(self.ground),
                                if hash((x + f) % n, y, self.seed).is_multiple_of(23) {
                                    22
                                } else {
                                    0
                                },
                            )
                        } else {
                            pixel(56 + k % 8)
                        };
                        let mut c = if custom {
                            if self.source.is_empty() {
                                shift(
                                    color(self.ink),
                                    ((rnd % 5) as i32 - 2) * 5
                                        + if hash(x / 4, y / 4, self.seed.wrapping_add(k % 3))
                                            .is_multiple_of(4)
                                        {
                                            12
                                        } else {
                                            0
                                        },
                                )
                            } else {
                                color(self.source[(x + y * n) as usize])
                            }
                        } else {
                            pixel(k)
                        };
                        if k >= 56 {
                            c = if custom || self.transparent {
                                bg
                            } else {
                                pixel(k)
                            }
                        } else {
                            let (u, v) = (n - 1 - x, n - 1 - y);
                            let mut d = n;
                            for (j, a) in [y, y.max(u), u, u.max(v), v, v.max(x), x, x.max(y)]
                                .iter()
                                .enumerate()
                            {
                                if mask & (1 << j) == 0 {
                                    d = d.min(*a)
                                }
                            }
                            if self.view == "platform" && (mask & 1 != 0 || y > n / 4) {
                                c = shift(color(self.ground), -40 + (rnd % 24) as i32);
                                if mask & 1 == 0 && y == n / 4 + 1 {
                                    c = shift(c, -36)
                                }
                            }
                            if custom && d == 0 {
                                c = shift(c, -65)
                            } else if custom && d == 1 {
                                c = shift(c, 25)
                            }
                            if d < n / 3 {
                                c = shift(c, -self.shadow * ((n / 3 - d) as i32) / (n / 3) as i32)
                            }
                            if d == 0 {
                                c = shift(c, -self.outline * 2)
                            } else if d <= n / 8 {
                                c = shift(c, self.rim)
                            }
                            if self.grain > 0 {
                                c = shift(c, ((rnd % 101) as i32 - 50) * self.grain / 100)
                            }
                            if self.transparent
                                && !custom
                                && pixel(k) == pixel(56 + k % 8)
                                && d <= n / 4
                            {
                                c = color(-1)
                            }
                            if self.frames > 1
                                && (custom || img.height() == 128)
                                && rnd % 33 == f % 33
                            {
                                c = shift(c, 38)
                            }
                        }
                        out.put_pixel(k % 8 * n + xx, (f * 8 + k / 8) * n + yy, grade(c, self))
                    }
                }
            }
        }
        out
    }
    pub fn preview(&self) -> Value {
        json!({"image":enc(&self.atlas()),"ids":self.indices(),"timeline":self.timeline(),"lookup":table(self.rules)})
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reference() {
        assert_eq!(
            table(8),
            serde_json::from_str::<Vec<usize>>(include_str!("../tests/neighbors.json")).unwrap()
        );
        assert_eq!(canonical(2), 0);
        assert_eq!(canonical(7), 7);
        assert_eq!(masks().len(), 47);
        assert_eq!(hash(0, 0, 0), 0);
        assert_eq!(hash(1, 8, 104), 2119921541);
        for (i, data) in ART.iter().enumerate() {
            let a = image::load_from_memory(data).unwrap().into_rgba8();
            let p = Project {
                preset: i,
                frames: a.height() / 128,
                ..Default::default()
            };
            assert!(a == p.atlas(), "sheet {i}")
        }
    }
    #[test]
    fn document_round_trip() {
        let source = vec![0x13b7a2; 256];
        let p = Project {
            source,
            seed: u32::MAX,
            view: "iso".into(),
            ..Default::default()
        };
        let v = serde_json::to_value(&p).unwrap();
        let q = Project::read(v.clone()).unwrap();
        assert_eq!(serde_json::to_value(&q).unwrap(), v);
        assert!(p.atlas() == q.atlas());
        assert!(Project::read(json!({"schema":1})).is_err());
        assert!(Project::read(json!({"blueprint":null})).is_err());
    }
    #[test]
    fn unity_source_layer() {
        let mut v: Value = serde_json::from_str(include_str!("../tests/unity.json")).unwrap();
        v["blueprint"]["parts"] = json!([
            {"type":0,"art":{"size":16,"pixels":vec![0;256]}},
            {"type":1,"art":{"size":16,"pixels":vec![0x1cbb53;256]}}
        ]);
        let p = Project::read(v.clone()).unwrap();
        assert_eq!(p.source, vec![0x1cbb53; 256]);
        assert_eq!(p.legacy, Some(v));
    }
    #[test]
    fn migration() {
        let p = Project::read(serde_json::from_str(include_str!("../tests/unity.json")).unwrap())
            .unwrap();
        assert_eq!(p.name, "Star meadow");
        assert!(p.legacy.is_some());
        assert!(Project::read(json!({"schema":2})).is_err())
    }
    #[test]
    fn variants() {
        for view in ["terrain", "platform", "iso"] {
            for rules in [0, 4, 8] {
                let p = Project {
                    size: 8,
                    view: view.into(),
                    preset: 12,
                    rules,
                    ping: true,
                    ..Default::default()
                };
                assert_eq!(p.timeline(), vec![0, 1, 2, 3, 2, 1]);
                assert!(p.atlas() == p.atlas());
                assert!(p.indices().iter().all(|&v| v < 64))
            }
        }
    }
}
