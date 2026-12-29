// Desktop equivalents of Blueprint, RuleSettings and the logical 64-cell layout.
use crate::core::*;
use image::{Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Rule {
    pub required: u8,
    pub excluded: u8,
    pub piece: u8,
    pub muted: bool,
    pub still: bool,
    pub collision: u8,
}
impl Rule {
    pub fn matches(&self, m: u8) -> bool {
        !self.muted && self.required & m == self.required && self.excluded & m == 0
    }
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Layer {
    pub rise: i32,
    pub turn: u8,
    pub flip: bool,
    pub zone: u8,
    pub mask: Vec<i32>,
    pub name: String,
    pub kind: u8,
    pub blend: u8,
    pub color: i32,
    pub opacity: u8,
    pub width: u8,
    pub density: u8,
    pub seed: u32,
    pub locked: bool,
    pub hidden: bool,
    pub travel: i32,
    pub art: Vec<i32>,
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Studio {
    pub work: crate::work::Work,
    pub junction: crate::junction::Junction,
    pub look: Option<crate::style::Art>,
    pub layers: Vec<Layer>,
    pub effects: BTreeMap<String, i32>,
    pub custom: Vec<Rule>,
    pub order: Vec<i32>,
    pub holds: Vec<u32>,
    pub weights: Vec<u32>,
    pub edits: BTreeMap<usize, Vec<i32>>,
    pub locked: Vec<usize>,
    pub shapes: Vec<u8>,
    pub palette: Vec<i32>,
    pub footstep: String,
    pub notes: String,
}
pub fn mix(mut a: Rgba<u8>, b: Rgba<u8>, opacity: i32, mode: u8) -> Rgba<u8> {
    if b[3] == 0 || opacity <= 0 {
        return a;
    }
    if a[3] == 0 {
        return b;
    }
    for i in 0..3 {
        let x = a[i] as i32;
        let y = b[i] as i32;
        let z = match mode {
            1 => x * y / 255,
            2 => 255 - (255 - x) * (255 - y) / 255,
            3 => {
                if x < 128 {
                    2 * x * y / 255
                } else {
                    255 - 2 * (255 - x) * (255 - y) / 255
                }
            }
            4 => x + (2 * y - 255) * x * (255 - x) / 65025,
            5 => (x + y).min(255),
            6 => (x - y).abs(),
            7 => x.min(y),
            8 => x.max(y),
            _ => y,
        };
        a[i] = (x + (z - x) * opacity.min(100) / 100).clamp(0, 255) as u8
    }
    a
}
pub fn rgb(c: Rgba<u8>) -> i32 {
    if c[3] == 0 {
        -1
    } else {
        (c[0] as i32) << 16 | (c[1] as i32) << 8 | c[2] as i32
    }
}
fn distance(a: Rgba<u8>, b: Rgba<u8>) -> i32 {
    (0..3).map(|i| (a[i] as i32 - b[i] as i32).pow(2)).sum()
}
impl Studio {
    pub fn get(&self, k: &str) -> i32 {
        *self.effects.get(k).unwrap_or(&0)
    }
    pub fn on(&self, k: &str) -> bool {
        self.get(k) > 0
    }
    pub fn check(&self, n: u32) -> Res<()> {
        self.junction.check(n)?;
        self.work.check(n)?;
        if let Some(a) = &self.look {
            a.check()?;
        }
        let bad = |v: &Vec<i32>| {
            v.len() != n.pow(2) as usize || v.iter().any(|x| !(-1..=0xffffff).contains(x))
        };
        if !(0..=crate::catalog::COUNT as i32).contains(&self.get("catalog"))
            || self.layers.len() > 32
            || self.layers.iter().any(|l| {
                l.kind > 11
                    || l.rise.unsigned_abs() > 64
                    || l.turn > 3
                    || l.zone > 5
                    || !l.mask.is_empty() && bad(&l.mask)
                    || l.blend > 8
                    || l.name.len() > 160
                    || l.opacity > 100
                    || l.density > 100
                    || l.width > 64
                    || l.travel.unsigned_abs() > 64
                    || !l.art.is_empty() && bad(&l.art)
            })
            || self.custom.len() > 64
            || self
                .custom
                .iter()
                .any(|r| r.required & r.excluded != 0 || r.piece > 55 || r.collision > 2)
            || self.weights.len() > 10
            || self.weights.iter().any(|w| *w > 100)
            || self.shapes.len() > 64
            || self.shapes.iter().any(|s| *s > 3)
            || self.edits.iter().any(|(k, a)| *k >= 1024 || bad(a))
            || self.locked.len() > 64
            || self.locked.iter().any(|k| *k >= 64)
            || self.order.len() > 16
            || self.order.iter().any(|x| !(-1..16).contains(x))
            || self.holds.len() > 16
            || self.holds.iter().any(|x| !(1..=8).contains(x))
            || self.effects.len() > 128
            || self
                .effects
                .iter()
                .any(|(k, v)| k.len() > 48 || !(-100..=0xffffff).contains(v))
            || self.palette.len() > 256
            || self.palette.iter().any(|x| !(0..=0xffffff).contains(x))
            || self.notes.len() > 8192
            || self.footstep.len() > 128
        {
            return Err("Invalid art, timing, layer or rule data. Check the tile dimensions and rule masks.".into());
        }
        Ok(())
    }
    pub fn variant(&self, x: u32, y: u32, seed: u32) -> usize {
        let block = self.get("patch").clamp(1, 32) as u32;
        let pick = |x: i32, y: i32, skip: u16| {
            let h = hash(
                (if self.on("diagonal") { x + y } else { x }).div_euclid(block as i32) as u32,
                y.div_euclid(block as i32) as u32,
                seed ^ self.get("offset") as u32,
            );
            if self.weights.is_empty() && skip == 0 {
                return Some((h % 10) as usize);
            }
            let weight = |i: usize| {
                if skip & (1 << i) != 0 {
                    0
                } else {
                    *self.weights.get(i).unwrap_or(&10)
                }
            };
            let sum: u32 = (0..10).map(weight).sum();
            if sum == 0 {
                return None;
            }
            let mut key = h % sum;
            for i in 0..10 {
                let w = weight(i);
                if key < w {
                    return Some(i);
                }
                key -= w
            }
            None
        };
        let (x, y) = (x as i32, y as i32);
        let mut skip = 0;
        if self.on("separate") && (x + y) % 2 != 0 {
            for (a, b) in [(0, 1), (1, 0), (0, -1), (-1, 0)] {
                skip |= 1 << pick(x + a, y + b, 0).unwrap_or(0)
            }
        }
        pick(x, y, skip).or_else(|| pick(x, y, 0)).unwrap_or(0)
    }
}
impl Project {
    pub fn lookup(&self) -> Vec<usize> {
        let mut lut = table(self.rules);
        let s = &self.studio;
        if self.rules != 0 {
            for (m, k) in lut.iter_mut().enumerate() {
                if let Some(r) = s.custom.iter().find(|r| r.matches(m as u8)) {
                    *k = r.piece as usize
                } else if s.on("only") {
                    *k = s.get("fallback").clamp(0, 55) as usize
                } else if *k == 46 && s.on("fixed") {
                    *k += s.get("fill").clamp(0, 9) as usize
                }
            }
        }
        lut
    }
    pub fn motion(&self) -> Vec<u32> {
        let s = &self.studio;
        let mut seq = vec![];
        for f in (0..self.frames).chain(
            (1..self.frames.saturating_sub(1))
                .rev()
                .filter(|_| self.ping),
        ) {
            seq.extend(std::iter::repeat_n(
                f,
                *s.holds.get(f as usize).unwrap_or(&1) as usize,
            ));
        }
        if s.on("reverse") {
            seq.reverse()
        }
        if self.frames > 1 {
            seq.extend(std::iter::repeat_n(0, s.get("rest").clamp(0, 64) as usize))
        }
        seq
    }
    pub fn coverage(&self) -> Value {
        let mut overlap = vec![];
        let mut gaps = vec![];
        let mut hits = vec![0; self.studio.custom.len()];
        for m in 0..=255u8 {
            let mut it = self
                .studio
                .custom
                .iter()
                .enumerate()
                .filter(|(_, r)| r.matches(m));
            if let Some((i, _)) = it.next() {
                hits[i] += 1;
                if it.next().is_some() {
                    overlap.push(m)
                }
            } else {
                gaps.push(m)
            }
        }
        json!({"overlap":overlap,"gaps":gaps,"hits":hits})
    }
    pub fn finish(&self, a: &mut RgbaImage) {
        let n = self.size;
        let s = &self.studio;
        let ms = masks();
        let e = |k: &str| s.get(k).clamp(-100, 100);
        let (depth, width, slope, thickness) = (
            e("depth").clamp(1, 32) as u32,
            e("border").max(0) as u32,
            e("slope"),
            e("thickness"),
        );
        let join = e("join");
        let tint = color(s.get("tint"));
        let from = color(s.get("from"));
        let to = color(s.get("to"));
        let weather = [
            e("rain"),
            e("snow"),
            e("moss"),
            e("sparks"),
            e("wet"),
            e("glow"),
        ];
        let (warm, levels, block, cracks, dots, replace, tol) = (
            e("warmth"),
            e("levels"),
            e("block").max(1) as u32,
            e("cracks"),
            e("dots"),
            s.on("replace"),
            e("tolerance"),
        );
        let (ladder, roots, bricks, round) = (
            s.on("ladder"),
            e("roots"),
            s.on("bricks"),
            s.on("round") || s.get("ends") == 1,
        );
        let ink = |k: &str, d| color(s.effects.get(k).copied().unwrap_or(d));
        let (wall, rail, rung) = (
            e("wallWidth").max(0) as u32,
            ink("rail", 0xc38849),
            s.effects.get("rungGap").copied().unwrap_or(4).clamp(2, 32) as u32,
        );
        let (left_ink, right_ink) = (ink("left", 0x5a4131), ink("right", 0x372b32));
        let (over, vines, under) = (
            e("overhang").max(0) as u32,
            e("vines").max(0) as u32,
            e("underside").max(0) as u32,
        );
        let (broken, float) = (e("ends") == 2, s.on("floating"));

        let (wind, growth, rot) = (
            e("wind"),
            e("growth").max(0) as u32,
            e("corruption").max(0) as u32,
        );
        let ambient = e("ambient");
        let density = s
            .effects
            .get("density")
            .copied()
            .unwrap_or(15)
            .clamp(0, 100) as u32;
        let particle = ink("ambientColor", 0xffedaf);
        let glow_ink = ink("glowInk", 0xffcb54);
        let style = s
            .look
            .as_ref()
            .filter(|a| a.enabled)
            .map(|a| a.prepare(n, self.seed, self.frames));
        let block = block.max(s.look.as_ref().filter(|a| a.enabled).map_or(1, |a| a.block));
        let active = style.is_some()
            || !s.effects.is_empty()
            || !s.layers.is_empty()
            || !s.palette.is_empty();
        let repair = s.on("repair") && self.view != "iso";
        for f in 0..self.frames {
            for k in 0..64u32 {
                let frame = s.order.get(f as usize).copied().unwrap_or(f as i32);
                let (left, top) = (k % 8 * n, (k / 8 + f * 8) * n);
                let edit = s.edits.get(&((64 * f + k) as usize));
                let mask = *ms.get(k as usize).unwrap_or(&255);
                if edit.is_none() && frame >= 0 && !active {
                    continue;
                }
                for y in 0..n {
                    for x in 0..n {
                        let put = |a: &mut RgbaImage, c| a.put_pixel(left + x, top + y, c);
                        if let Some(buf) = edit {
                            put(a, color(buf[(x + y * n) as usize]));
                            continue;
                        }
                        if frame < 0 {
                            put(a, color(-1));
                            continue;
                        }
                        let t = frame as u32;
                        let mut c = *a.get_pixel(left + x / block * block, top + y / block * block);
                        if c[3] == 0 {
                            continue;
                        }
                        let h = hash(x, y, self.seed ^ k);
                        let dist = [
                            y,
                            y.max(n - 1 - x),
                            n - 1 - x,
                            (n - 1 - x).max(n - 1 - y),
                            n - 1 - y,
                            (n - 1 - y).max(x),
                            x,
                            x.max(y),
                        ]
                        .into_iter()
                        .enumerate()
                        .filter_map(|(i, d)| (mask & (1 << i) == 0).then_some(d))
                        .min()
                        .unwrap_or(n);
                        if self.view == "platform" && k < 56 && !s.on("disableShape") {
                            let dy =
                                if slope > 0 { n - 1 - x } else { x } * slope.unsigned_abs() / 100;
                            let cap = if thickness > 0 { thickness as u32 } else { n };
                            let inset = if float {
                                y.saturating_sub(dy + 1) / 3
                            } else {
                                0
                            };
                            let notch = if y >= dy + 2 { over } else { 0 };
                            let chip = if broken { h % 3 } else { 0 };
                            let left_edge = mask & 64 == 0;
                            let right_edge = mask & 4 == 0;
                            if left_edge && x < inset + notch + chip
                                || right_edge && n - 1 - x < inset + notch + chip
                            {
                                put(a, color(-1));
                                continue;
                            }
                            let vine = vines > 0
                                && hash(x, 0, self.seed ^ 19) % 100 < vines
                                && y < dy + cap + 2 + hash(x, 0, self.seed ^ 32) % n;
                            if mask & 1 == 0
                                && (y < dy
                                    || thickness > 0
                                        && y >= dy + thickness as u32
                                        && !vine
                                        && !(roots > 0
                                            && hash(x, 0, self.seed) % 100 < roots as u32
                                            && y < dy + thickness as u32 + 1 + h % 5)
                                    || round && dist == 0 && y == dy && (x == 0 || x == n - 1))
                            {
                                put(a, color(-1));
                                continue;
                            }
                            if left_edge && x < wall {
                                c = left_ink
                            }
                            if right_edge && n - 1 - x < wall {
                                c = right_ink
                            }
                            if under > 0 && y + under >= dy + cap && mask & 1 == 0 {
                                c = shift(c, -45)
                            }
                            if vine && y >= dy + cap {
                                c = color(if h.is_multiple_of(2) {
                                    0x597537
                                } else {
                                    0x8ba248
                                })
                            }
                            if bricks
                                && (y > n / 4 || mask & 1 != 0)
                                && (y % 4 == 0 || (x + (y / 4 % 2) * 4).is_multiple_of(8))
                            {
                                c = shift(c, -35)
                            }
                            if ladder
                                && (x == n / 4
                                    || x == 3 * n / 4
                                    || y.is_multiple_of(rung) && x > n / 4 && x < 3 * n / 4)
                            {
                                c = rail
                            }
                        }
                        if k < 56 && dist < width {
                            let b = match join {
                                1 => color(0x70a440),
                                2 => color(if (h + t).is_multiple_of(4) {
                                    0xd7ffff
                                } else {
                                    0x80d8de
                                }),
                                3 => color(0x684637),
                                4 => color(0x233753),
                                _ => tint,
                            };
                            c = mix(c, b, e("mix") * (width - dist) as i32 / width as i32, 0)
                        }
                        for l in &s.layers {
                            if l.hidden || l.opacity == 0 {
                                continue;
                            }
                            let u = (x as i32 - l.travel * t as i32).rem_euclid(n as i32) as u32;
                            let v = (y as i32 - l.rise * t as i32).rem_euclid(n as i32) as u32;
                            let (mut u, mut v) = (if l.flip { n - 1 - u } else { u }, v);
                            for _ in 0..l.turn {
                                (u, v) = (n - 1 - v, u)
                            }
                            let w = l.width.max(1) as u32;
                            if l.mask.get((v * n + u) as usize).is_some_and(|x| *x < 0)
                                || match l.zone {
                                    1 => x < n / 4 || x >= n - n / 4 || y < n / 4 || y >= n - n / 4,
                                    2 => dist >= w,
                                    3 => y >= n / 2,
                                    4 => y < n / 2,
                                    5 => dist < w,
                                    _ => false,
                                }
                            {
                                continue;
                            }
                            let noise = hash(u / w, v / w, l.seed);
                            let draw = match l.kind {
                                0 => k >= 56,
                                1 => k < 56,
                                2 => k < 56 && noise % 100 < l.density as u32,
                                3 => {
                                    k < 56
                                        && dist < w
                                        && (x < w || x + w >= n)
                                        && (y < w || y + w >= n)
                                }
                                4 => dist < w,
                                5 => k < 56 && y > n / 4,
                                6 => dist == w,
                                7 => k < 56 && y + w >= n,
                                8 => dist == 0,
                                9 => {
                                    k < 56
                                        && if !l.art.is_empty() {
                                            hash(k, 0, l.seed) % 100 < l.density as u32
                                        } else {
                                            noise % 100 < l.density as u32
                                                && (u.is_multiple_of(w) || y.is_multiple_of(w))
                                        }
                                }
                                10 => true,
                                _ => !l.art.is_empty(),
                            };
                            if draw {
                                let b = if l.art.is_empty() {
                                    color(l.color)
                                } else {
                                    color(l.art[(v * n + u) as usize])
                                };
                                c = mix(c, b, l.opacity as i32, l.blend)
                            }
                        }
                        if let Some(style) = &style {
                            c = style.paint(c, [x, y, t], mask, k < 56);
                            if c[3] == 0 {
                                put(a, c);
                                continue;
                            }
                        }
                        if k < 56 {
                            if dist < depth && (h % 100) < dots.max(0) as u32 {
                                c = shift(c, 42)
                            }
                            if hash((x + y / 3) % n, 0, self.seed) % 100 < cracks.max(0) as u32
                                && y < n * 2 / 3
                            {
                                c = shift(c, -55)
                            }
                            if y < depth && mask & 1 == 0 && h % 100 < weather[1].max(0) as u32 {
                                c = color(0xe4f7ff)
                            }
                            if dist < depth && h % 100 < weather[2].max(0) as u32 {
                                c = mix(c, color(0x6d9533), 65, 0)
                            }
                        }
                        if growth > 0 && dist < depth + 2 && h % 100 < growth {
                            c = mix(c, color(0x96bd49), 50, 0)
                        }
                        if rot > 0 && hash(x / 2, y / 2, self.seed ^ k) % 100 < rot {
                            c = mix(c, color(0x532056), 65, 0)
                        }
                        let drift = (x as i32 - wind.clamp(-100, 100) * n as i32 * t as i32 / 400)
                            .rem_euclid(n as i32) as u32;
                        if ambient > 0 {
                            let up = matches!(ambient, 3 | 4 | 5 | 6 | 7 | 9);
                            let row = if up { (y + t) % n } else { (y + n - t % n) % n };
                            let col = match ambient {
                                1 | 2 => (drift + t / 2) % n,
                                8 => (drift + t) % n,
                                10 => x,
                                _ => drift,
                            };
                            let a = hash(col, row, self.seed ^ ambient as u32);
                            if a % 600 < density && (ambient != 10 || y > n / 2) {
                                c = mix(
                                    c,
                                    particle,
                                    if ambient == 7 {
                                        40 + ((a + t) % 4) as i32 * 20
                                    } else {
                                        85
                                    },
                                    0,
                                )
                            }
                        }
                        if weather[5] > 0 && h % 100 < weather[5] as u32 {
                            c = mix(c, glow_ink, weather[5] / 3, 0)
                        }
                        if weather[0] > 0
                            && hash(drift, (y + n - t % n) % n, self.seed) % 400 < weather[0] as u32
                        {
                            c = mix(c, color(0xabe6ff), 65, 0)
                        }
                        if weather[3] > 0
                            && hash(x, (y + t) % n, self.seed) % 800 < weather[3] as u32
                        {
                            c = color(0xffdf65)
                        }
                        c = shift(c, (weather[5] - weather[4]) / 2);
                        c[0] = (c[0] as i32 + warm).clamp(0, 255) as u8;
                        c[2] = (c[2] as i32 - warm).clamp(0, 255) as u8;
                        if replace && distance(c, from) <= tol * tol * 3 {
                            c = to
                        }
                        if levels > 1 {
                            for i in 0..3 {
                                c[i] = (((c[i] as i32 * (levels - 1) + 127) / 255) * 255
                                    / (levels - 1)) as u8
                            }
                        }
                        if let Some(&v) = s.palette.iter().min_by_key(|&&v| distance(c, color(v))) {
                            c = color(v)
                        }
                        put(a, c)
                    }
                }
                if repair && k >= 46 && edit.is_none() {
                    for i in 0..n {
                        a.put_pixel(left + n - 1, top + i, *a.get_pixel(left, top + i));
                        a.put_pixel(left + i, top + n - 1, *a.get_pixel(left + i, top));
                    }
                }
            }
        }
    }
}

fn bitmap(v: &Value, n: u32) -> Option<Vec<i32>> {
    let w = v["size"].as_u64()? as usize;
    let pixels = v["pixels"].as_array()?;
    if !(1..=256).contains(&w) || pixels.len() != w * w {
        return None;
    }
    let n = n as usize;
    (0..n * n)
        .map(|i| {
            pixels[(i % n * w / n) + (i / n * w / n) * w]
                .as_i64()
                .map(|v| v.clamp(-1, 0xffffff) as i32)
        })
        .collect()
}
impl Project {
    pub fn migrate(&mut self, d: &Value) -> Res<()> {
        if let Some(parts) = d["parts"].as_array() {
            crate::forge::import_classic(self, parts)?
        }
        let s = &mut self.studio;
        let num = |v: &Value, k: &str, b: i64| v[k].as_i64().unwrap_or(b);
        let t = &d["tools"];
        let w = &mut s.work;
        for key in ["propTop", "propFlip", "split", "lighting", "manifest"] {
            if t[key] == true {
                w.values.insert(key.into(), 1);
            }
        }
        if let Some(c) = t["threshold"].as_i64() {
            w.values.insert("cutoff".into(), c.clamp(0, 255) as i32);
        }
        if let Some(c) = t["chance"].as_i64() {
            s.effects.insert("active".into(), c.clamp(0, 100) as i32);
        }
        let variants = &t["variants"];
        w.stamp = bitmap(&variants["stamp"], self.size).unwrap_or_default();
        for (name, key) in [
            ("hue", "patchHue"),
            ("saturation", "patchSat"),
            ("brightness", "patchLight"),
            ("spacing", "spacing"),
            ("chance", "chance"),
            ("span", "propSize"),
        ] {
            if let Some(n) = variants[name].as_i64() {
                w.values.insert(key.into(), n.clamp(-180, 180) as i32);
            }
        }
        if t["weather"]["spread"] == true {
            w.values.insert("spreadGrowth".into(), 1);
        }
        if t["platform"]["autoCollider"] == true {
            w.values.insert("trace".into(), 1);
        }
        for (name, key, scale) in [("buildup", "buildup", 1.), ("windSpeed", "windSpeed", 100.)] {
            if let Some(v) = t["weather"][name].as_f64() {
                w.values
                    .insert(key.into(), (v * scale).round().clamp(0., 500.) as i32);
            }
        }
        w.mask = bitmap(&t["motionMask"], self.size).unwrap_or_default();
        w.sequence = t["sequence"]
            .as_array()
            .into_iter()
            .flatten()
            .take(16)
            .filter_map(|b| bitmap(b, self.size))
            .collect();
        w.links = t["links"]
            .as_array()
            .into_iter()
            .flatten()
            .take(12)
            .map(|b| bitmap(b, self.size).unwrap_or_else(|| vec![-1; self.size.pow(2) as usize]))
            .collect();
        if let Some(a) = t["adjustments"].as_array() {
            w.grades = serde_json::from_value(json!(a)).map_err(err)?
        }
        if t["weather"]["freeze"] == true {
            w.values.insert("frozen".into(), 1);
        }
        if let Some(seconds) = t["weather"]["seasonSeconds"].as_f64().filter(|v| *v > 0.) {
            w.values
                .insert("dayLength".into(), seconds.clamp(4., 300.) as i32);
            w.values.insert("seasons".into(), 1);
            w.values.insert("clock".into(), 1);
        }
        if t["trigger"] == 1 {
            w.values.insert("contact".into(), 1);
        }
        if d["collision"] == 2 {
            if let Some(a) = d["polygon"].as_array() {
                w.polygon = a
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|c| {
                        [
                            c[0].as_f64().unwrap_or_default() as f32,
                            c[1].as_f64().unwrap_or_default() as f32,
                        ]
                    })
                    .collect()
            }
        }

        if d["look"].is_object() {
            s.look = serde_json::from_value(d["look"].clone()).ok();
        }
        if let Some(surfaces) = t["surfaces"].as_array() {
            for tile in surfaces.iter().take(8) {
                s.junction.surfaces.push(
                    bitmap(tile, self.size).unwrap_or_else(|| vec![-1; self.size.pow(2) as usize]),
                );
            }
            for pair in t["joins"].as_array().into_iter().flatten().take(28) {
                if let Ok(r) = serde_json::from_value::<crate::junction::Pair>(pair.clone()) {
                    if r.a < s.junction.surfaces.len()
                        && r.b < s.junction.surfaces.len()
                        && r.a != r.b
                    {
                        s.junction.pairs.push(r)
                    }
                }
            }
            s.junction.fps = num(t, "foamSpeed", 5).clamp(1, 60) as u8;
            s.junction.sides = t["diagonals"] == false;
        }
        let single = &d["single"];
        for k in [
            "inner",
            "outer",
            "inset",
            "angle",
            "fringe",
            "bright",
            "dark",
            "relief",
            "style",
            "thickness",
        ] {
            if let Some(v) = single[k].as_i64() {
                let name = match k {
                    "style" => "edgeStyle",
                    "thickness" => "edgeWidth",
                    _ => k,
                };
                s.effects.insert(name.into(), v.clamp(0, 0xffffff) as i32);
            }
        }
        if single["exactColors"] == true {
            s.effects.insert("exactColors".into(), 1);
        }
        if d["road"] == true {
            s.effects.insert("road".into(), 1);
            s.effects.insert(
                "roadWidth".into(),
                num(d, "roadWidth", 55).clamp(1, 100) as i32,
            );
        }
        let r = &d["rules"];
        let platform = &t["platform"];
        self.contrast = num(d, "contrast", 0).clamp(-100, 100) as i32;
        self.random = d["syncStart"] != true;
        self.spread = num(d, "speedVariation", 0).clamp(0, 75) as u32;
        self.rules = if r["omit"] == true {
            0
        } else if r["layout"] == 1 {
            4
        } else {
            8
        };
        s.footstep = d["footstep"].as_str().unwrap_or("").to_string();
        if let Some(v) = r["custom"].as_array() {
            s.custom = serde_json::from_value(json!(v)).map_err(err)?
        }
        for (v, keys) in [
            (d, "collision"),
            (r, "fallback fill freeze"),
            (
                t,
                "reverse rest repair block levels replace from to tolerance continuous gust flowX flowY phase delay playChance",
            ),
            (
                platform,
                "ladder slope roots cracks thickness oneWay destructible vines overhang underside floating rungGap rail left right wallWidth ends",
            ),
            (&t["weather"], "snow rain moss wet glow wind growth corruption ambient density ambientColor glowInk footprints ripples bend damageStages"),
            (&t["variants"], "patch diagonal separate offset"),
        ] {
            for key in keys.split_whitespace() {
                let a = v[key]
                    .as_bool()
                    .map(i32::from)
                    .unwrap_or(num(v, key, 0).clamp(-100, 0xffffff) as i32);
                if a != 0 || matches!(key,"collision"|"flowX"|"playChance"|"density"|"ambientColor"|"glowInk"|"rail"|"left"|"right") && v[key].is_number() {
                    s.effects.insert(key.to_owned(), a);
                }
            }
        }

        if r["layout"] == 2 {
            s.effects.insert("only".into(), 1);
        }
        if r["interior"] == 1 {
            s.effects.insert("fixed".into(), 1);
        }
        if let Some(v) = d["movement"].as_f64() {
            s.effects
                .insert("movement".into(), (v * 100.).clamp(0., 300.) as i32);
        }
        if let Some(v) = t["friction"].as_f64() {
            s.effects
                .insert("friction".into(), (v * 100.).round().clamp(0., 100.) as i32);
        }
        if let Some(v) = t["damage"].as_f64() {
            s.effects.insert("damage".into(), v.clamp(0., 100.) as i32);
        }
        for (src, dest) in [
            (&d["holds"], &mut s.holds),
            (&t["variants"]["weights"], &mut s.weights),
        ] {
            if let Some(v) = src.as_array() {
                *dest = serde_json::from_value(json!(v)).map_err(err)?
            }
        }
        if let Some(v) = d["order"].as_array() {
            s.order = serde_json::from_value(json!(v)).map_err(err)?
        }
        if let Some(v) = platform["shapes"].as_array() {
            s.shapes = serde_json::from_value(json!(v)).map_err(err)?
        }
        if let Some(v) = d["customPalette"].as_array() {
            s.palette = serde_json::from_value(json!(v)).map_err(err)?
        }
        for part in d["parts"].as_array().into_iter().flatten() {
            if part["classic"] == true {
                continue;
            }
            let kind = num(part, "type", 1).clamp(0, 11) as u8;
            let art = bitmap(&part["art"], self.size).unwrap_or_default();
            if kind == 1 && !art.is_empty() && part["visible"] != false {
                self.source = art;
                continue;
            }
            let colors = &part["colors"];
            if colors.is_array() || !art.is_empty() {
                s.layers.push(Layer {
                    name: [
                        "Base",
                        "Surface",
                        "Texture",
                        "Corners",
                        "Edge",
                        "Wall",
                        "Highlight",
                        "Shadow",
                        "Outline",
                        "Decoration",
                        "Overlay",
                        "Artwork",
                    ][kind as usize]
                        .into(),
                    kind,
                    blend: num(part, "blend", 0).clamp(0, 8) as u8,
                    color: colors[3].as_i64().unwrap_or(0x64a680) as i32,
                    opacity: num(part, "opacity", 100).clamp(0, 100) as u8,
                    seed: num(part, "seed", 0) as u32,
                    width: num(part, "width", 1).clamp(1, 64) as u8,
                    density: num(part, "density", 35).clamp(0, 100) as u8,
                    rise: num(part, "travelY", 0).clamp(-64, 64) as i32,
                    flip: part["flip"] == true,
                    zone: num(part, "placement", 0).clamp(0, 5) as u8,
                    turn: (num(part, "rotation", 0).rem_euclid(360) / 90) as u8,
                    mask: bitmap(&part["mask"], self.size).unwrap_or_default(),
                    travel: num(part, "travelX", 0).clamp(-64, 64) as i32,
                    hidden: part["visible"] == false || part["classic"] == true,
                    locked: part["locked"] == true,
                    art,
                })
            }
        }
        for key in ["edits", "frozen"] {
            for v in d[key].as_array().into_iter().flatten() {
                let cell = num(v, "cell", -1);
                let frame = num(v, "frame", -1);
                if !(0..64).contains(&cell) {
                    continue;
                }
                if let Some(buf) = bitmap(v, self.size) {
                    for f in 0..self.frames as usize {
                        if frame < 0 || frame == f as i64 {
                            s.edits.insert(f * 64 + cell as usize, buf.clone());
                        }
                    }
                    if key == "frozen" && !s.locked.contains(&(cell as usize)) {
                        s.locked.push(cell as usize)
                    }
                }
            }
        }
        Ok(())
    }
    pub fn inspect(&self) -> Res<Value> {
        let a = self.render()?;
        let n = self.size;
        let mut seams = vec![];
        let mut empty = vec![];
        let mut moving = vec![];
        for k in 0..64 {
            let (x, y) = (k % 8 * n, k / 8 * n);
            let mut blank = true;
            let mut moves = false;
            let mut mismatch = 0;
            for i in 0..n {
                if a.get_pixel(x + i, y) != a.get_pixel(x + i, y + n - 1) {
                    mismatch += 1
                }
                if a.get_pixel(x, y + i) != a.get_pixel(x + n - 1, y + i) {
                    mismatch += 1
                }
                for j in 0..n {
                    let c = a.get_pixel(x + i, y + j);
                    blank &= c[3] == 0;
                    if !moves {
                        moves = (1..self.frames).any(|f| a.get_pixel(x + i, y + j + f * 8 * n) != c)
                    }
                }
            }
            if k >= 46 && mismatch > 0 && self.view != "iso" {
                seams.push(json!({"tile":k,"pixels":mismatch}))
            }
            if blank {
                empty.push(k)
            }
            if moves {
                moving.push(k)
            }
        }
        Ok(
            json!({"seams":seams,"empty":empty,"moving":moving,"bytes":png(&a).len(),"coverage":self.coverage(),"timeline":self.timeline(),"imported":self.legacy.is_some(),"layers":self.studio.layers.len()+self.studio.work.advanced["parts"].as_array().map_or(0,Vec::len),"edits":self.studio.edits.len()}),
        )
    }
}
// Keep the logical atlas independent of sheet presentation and engine IDs.
pub fn hollow_slots() -> Vec<i32> {
    let lut = table(8);
    let mut slots = vec![-1; 160];
    for (left, rows) in [
        (
            0,
            &[
                "#######", "#######", "##...##", "##.#.##", "##...##", "#######", "#######",
            ][..],
        ),
        (8, &["###", "#.#", "###"][..]),
        (13, &[".#.", "###", ".#."][..]),
    ] {
        for (y, row) in rows.iter().enumerate() {
            for (x, c) in row.bytes().enumerate() {
                if c != b'#' {
                    continue;
                }
                let mut m = 0;
                for (i, (u, v)) in [
                    (0, -1),
                    (1, -1),
                    (1, 0),
                    (1, 1),
                    (0, 1),
                    (-1, 1),
                    (-1, 0),
                    (-1, -1),
                ]
                .into_iter()
                .enumerate()
                {
                    if rows
                        .get((y as i32 + v) as usize)
                        .and_then(|r| r.as_bytes().get((x as i32 + u) as usize))
                        == Some(&b'#')
                    {
                        m |= 1 << i
                    }
                }
                slots[left + x + y * 20] = lut[m] as i32
            }
        }
    }
    let mut g = 56;
    for y in 2..5 {
        for x in 2..5 {
            if x != 3 || y != 3 {
                slots[x + y * 20] = g;
                g += 1
            }
        }
    }
    for turn in 0..4 {
        for (x, y, mask) in [
            (8, 4, 92u8),
            (8, 5, 84),
            (8, 6, 116),
            (13, 4, 87),
            (13, 5, 95),
            (13, 6, 119),
        ] {
            if x == 13 && y == 6 && turn >= 2 {
                continue;
            }
            slots[x + turn + 20 * y] = lut[mask.rotate_left(2 * turn as u32) as usize] as i32;
        }
    }
    for i in 0..10 {
        slots[18 + i % 2 + 20 * (1 + i / 2)] = 46 + i as i32
    }
    slots
}
pub fn hollow(a: &RgbaImage) -> RgbaImage {
    let n = a.width() / 8;
    let mut result = RgbaImage::new(20 * n, a.height());
    for (slot, k) in hollow_slots().into_iter().enumerate() {
        if k < 0 {
            continue;
        }
        let (s, k) = (slot as u32, k as u32);
        for f in 0..a.height() / (8 * n) {
            for y in 0..n {
                for x in 0..n {
                    result.put_pixel(
                        s % 20 * n + x,
                        (f * 8 + s / 20) * n + y,
                        *a.get_pixel(k % 8 * n + x, (f * 8 + k / 8) * n + y),
                    );
                }
            }
        }
    }
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn priority_and_sides() {
        let mut p = Project {
            rules: 4,
            ..Default::default()
        };
        assert_eq!(p.lookup()[85], 46);
        for m in 0..=255usize {
            assert_eq!(p.lookup()[m], table(8)[m | 170]);
        }
        p.studio.custom = vec![
            Rule {
                required: 1,
                piece: 5,
                ..Default::default()
            },
            Rule {
                excluded: 2,
                piece: 3,
                ..Default::default()
            },
        ];
        assert_eq!(p.lookup()[1], 5);
        assert_eq!(p.lookup()[0], 3);
        assert_eq!(p.coverage()["hits"], json!([128, 64]));
        assert_eq!(p.coverage()["overlap"].as_array().unwrap().len(), 64);
        p.studio.custom[0].muted = true;
        assert_eq!(p.lookup()[1], 3);
        p.studio.custom[0].excluded = 1;
        assert!(p.validate().is_err());
    }
    #[test]
    fn all_hollow_positions() {
        let p = Project::default();
        let a = p.atlas();
        let b = hollow(&a);
        let layout = hollow_slots();
        assert_eq!(b.dimensions(), (320, 512));
        assert_eq!(layout[63], 0);
        for i in 0..64 {
            let slot = layout.iter().position(|&k| k == i).unwrap() as u32;
            let k = i as u32;
            for f in 0..4 {
                for x in 0..16 {
                    for y in 0..16 {
                        assert_eq!(
                            a.get_pixel(k % 8 * 16 + x, (k / 8 + 8 * f) * 16 + y),
                            b.get_pixel(slot % 20 * 16 + x, (slot / 20 + 8 * f) * 16 + y)
                        )
                    }
                }
            }
        }
    }
    #[test]
    fn locks_order_holds_and_files() {
        let mut p = Project {
            frames: 3,
            ping: true,
            ..Default::default()
        };
        p.studio.holds = vec![1, 2, 3];
        p.studio.order = vec![2, -1, 0];
        p.studio.effects.insert("reverse".into(), 1);
        p.studio.effects.insert("rest".into(), 2);
        p.studio.effects.insert("hollow".into(), 1);
        assert_eq!(p.timeline(), vec![1, 1, 2, 2, 2, 1, 1, 0, 0, 0]);
        p.studio.edits.insert(64, vec![0x112233; 256]);
        p.studio.locked.push(0);
        let q = Project::read(json!(p)).unwrap();
        let a = q.atlas();
        assert_eq!(*a.get_pixel(0, 128), color(0x112233));
        assert_eq!(*a.get_pixel(16, 128), color(-1));
        assert!(crate::export::tile_gif(&q, 0).unwrap().starts_with(b"GIF"));
        let tmp = tempfile::tempdir().unwrap();
        crate::export::export(&q, tmp.path(), &["Unity".into()]).unwrap();
        let meta: Value =
            serde_json::from_slice(&std::fs::read(tmp.path().join("Unity/Terrain.json")).unwrap())
                .unwrap();
        assert_eq!(meta["timeline"], json!(p.timeline()));
        assert!(tmp.path().join("Unity/Hollow.png").exists());
    }
    #[test]
    fn materials_weights_and_styles() {
        let mut p = Project::default();
        let original = p.atlas();
        let styles: Value = serde_json::from_str(include_str!("../ui/styles.json")).unwrap();
        for val in styles.as_object().unwrap().values() {
            p.studio.look = Some(serde_json::from_value(val.clone()).unwrap());
            p.validate().unwrap();
            assert_ne!(p.atlas().as_raw(), original.as_raw());
        }
        p.studio.look = None;
        p.studio.weights = vec![0; 10];
        p.studio.weights[7] = 1;
        p.cells.fill(true);
        assert_eq!(p.indices()[28], 53);
        let mut v: Value = serde_json::from_str(include_str!("../tests/unity.json")).unwrap();
        v["blueprint"]["frames"] = json!(16);
        v["blueprint"]["animate"] = json!(true);
        v["blueprint"]["speedVariation"] = json!(18);
        let q = Project::read(v).unwrap();
        assert!(q.studio.look.is_some());
        assert_eq!(q.frames, 16);
        assert_eq!(q.spread, 18);
        assert_eq!(q.atlas().height(), 2048);
    }
}
