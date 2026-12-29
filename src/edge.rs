// Quadrant-local distances let missing diagonals carve an inside corner
// without rounding a straight join shared with another tile.
use crate::{
    core::*,
    studio::{mix, Studio},
};
use image::Rgba;
pub struct Edge {
    outer: f64,
    inner: f64,
    depth: i32,
    style: i32,
    width: i32,
    strength: i32,
    fringe: u32,
    road: f64,
    dark: Rgba<u8>,
    bright: Rgba<u8>,
    light: [f64; 4],
    inks: Vec<Rgba<u8>>,
    seed: u32,
    n: u32,
}
impl Edge {
    pub fn new(p: &Project, s: &Studio) -> Self {
        let v = |k: &str, d: i32| s.effects.get(k).copied().unwrap_or(d).max(0);
        let mut inks = vec![];
        if s.on("exactColors") {
            for &b in &p.source {
                let c = color(b);
                if c[3] > 0 && !inks.contains(&c) {
                    inks.push(c);
                    if inks.len() == 256 {
                        break;
                    }
                }
            }
        }
        Self {
            outer: v("outer", 4).min((p.size / 2) as i32) as f64,
            inner: v("inner", 2).min((p.size / 2 - 1) as i32) as f64,
            style: v("edgeStyle", 0),
            width: v("edgeWidth", 2).min(64),
            strength: v("relief", 70).min(100),
            fringe: v("fringe", 22) as u32,
            depth: v("inset", 1).min(64),
            road: if s.on("road") {
                p.size as f64 * v("roadWidth", 55).clamp(1, 100) as f64 / 200.
            } else {
                0.
            },
            dark: color(v("dark", 0x172333)),
            bright: color(v("bright", 0xffefbc)),
            light: std::array::from_fn(|i| {
                (i as f64 * 90. - 90. - v("angle", 225) as f64)
                    .to_radians()
                    .cos()
            }),
            inks,
            seed: p.seed,
            n: p.size,
        }
    }
    pub fn shade(&self, c: Rgba<u8>, bg: Rgba<u8>, [x, y, t]: [u32; 3], mask: u8) -> Rgba<u8> {
        let n = self.n;
        let dx = x.min(n - 1 - x) as f64;
        let dy = y.min(n - 1 - y) as f64;
        let h = if x < n / 2 { 3 } else { 1 };
        let v = if y < n / 2 { 0 } else { 2 };
        let diag = if x < n / 2 {
            if y < n / 2 {
                128
            } else {
                32
            }
        } else if y < n / 2 {
            2
        } else {
            8
        };
        let (a, b) = (mask & (1 << (h * 2)) == 0, mask & (1 << (v * 2)) == 0);
        let mut side = if a && (!b || dx < dy) { h } else { v };
        let r = self.road;
        let d = if r > 0. {
            let u = n as f64 * 0.5 - dx - 0.5;
            let w = n as f64 * 0.5 - dy - 0.5;
            if a && b {
                let m = self.outer.min(r);
                let x = (u - r + m).max(0.);
                let y = (w - r + m).max(0.);
                if x + y > 0. {
                    m - x.hypot(y)
                } else {
                    r - u.max(w)
                }
            } else if !a && !b {
                side = if u < w { h } else { v };
                if mask & diag != 0 {
                    1000.
                } else {
                    r - u.min(w)
                }
            } else {
                r - if a { u } else { w }
            }
        } else if a && b {
            let m = self.outer;
            let u = (m - dx - 0.5).max(0.);
            let w = (m - dy - 0.5).max(0.);
            if u + w > 0. {
                m - u.hypot(w)
            } else {
                dx.min(dy) + 0.5
            }
        } else if a || b {
            (if a { dx } else { dy }) + 0.5
        } else if mask & diag != 0 {
            1000.
        } else {
            side = if dx > dy { h } else { v };
            let m = self.inner;
            ((dx + 0.5).hypot(dy + 0.5) - (0.5 + m) * (dx.min(dy) * 2. / m.max(1.)).min(1.))
                .max(dx.max(dy) - m + 0.5)
        };
        if d > n as f64 {
            return c;
        }
        let along = if side % 2 == 0 { x } else { y };
        let step = (n / 16).max(1);
        let mut trim = self.depth;
        if along >= step
            && along < n - step
            && hash(along / step, 1 << (2 * side), self.seed) % 100 < self.fringe
        {
            trim += step as i32
        }
        let d = d - trim.min(if r > 0. {
            (r - 0.5) as i32
        } else {
            (n / 2 - 1) as i32
        }) as f64;
        if d < 0. {
            return bg;
        }
        if self.width == 0 || self.style == 5 || self.strength == 0 || c[3] == 0 {
            return c;
        }
        let h = hash(along, 1 << (2 * side), self.seed);
        let width = self.width
            + if self.style == 2 {
                (h % 3 * step) as i32
            } else {
                0
            };
        let band = d as i32;
        if band >= width {
            return c;
        }
        let light = self.light[side];
        let mut b = if light > 0. { self.bright } else { self.dark };
        let mut amount = (0.4 + 0.6 * light.abs()) * (1. - 0.55 * band as f64 / width as f64);
        match self.style {
            1 if band == 0 || along.is_multiple_of((n / 2).max(4)) => {
                b = self.dark;
                amount = 1.
            }
            4 => {
                b = self.dark;
                amount = 1.
            }
            2 => {
                b = if band == 0 || h.is_multiple_of(4) {
                    self.dark
                } else {
                    self.bright
                };
                if h.is_multiple_of(3) {
                    amount *= 0.65
                }
            }
            3 => {
                b = self.bright;
                amount = if band == 0 {
                    1.
                } else if (h + t).is_multiple_of(3) {
                    0.8
                } else {
                    0.24
                }
            }
            _ => {}
        }
        let result = mix(c, b, (amount * self.strength as f64).round() as i32, 0);
        self.inks
            .iter()
            .min_by_key(|col| {
                (0..3)
                    .map(|i| (result[i] as i32 - col[i] as i32).abs())
                    .sum::<i32>()
            })
            .copied()
            .unwrap_or(result)
    }
}
