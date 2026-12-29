use crate::core::{color, hash, Res};
use crate::studio::mix;
use image::Rgba;
use serde::{Deserialize, Serialize};
use std::f64::consts::TAU;
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Art {
    pub enabled: bool,
    pub contour: u8,
    pub depth: u32,
    pub repeats: u32,
    pub inset: u32,
    pub bevel: u32,
    pub angle: i32,
    pub relief: i32,
    pub line: u32,
    pub ink: i32,
    pub light: i32,
    pub shade: i32,
    pub block: u32,
    pub remap: i32,
    pub dither: i32,
    pub screen: u8,
    pub profile: [u32; 16],
    pub palette: [i32; 6],
    pub layers: Vec<Pattern>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pattern {
    pub name: String,
    pub visible: bool,
    pub mirror: bool,
    pub stagger: bool,
    pub follow_edge: bool,
    pub mark: u8,
    pub zone: u8,
    pub blend: u8,
    pub opacity: i32,
    pub band: u32,
    pub inset: u32,
    pub across: i32,
    pub down: i32,
    pub rotation: u8,
    pub shift_x: i32,
    pub shift_y: i32,
    pub seed: i32,
    pub width: i32,
    pub coverage: i32,
    pub warp: i32,
    pub drift_x: i32,
    pub drift_y: i32,
    pub inks: [i32; 6],
    pub grid: usize,
    pub pixels: Vec<usize>,
}
impl Pattern {
    fn valid(&self) -> bool {
        self.name.len() <= 256
            && self.mark < 12
            && self.zone < 9
            && self.blend < 7
            && self.rotation < 4
            && self.inset <= 64
            && self.band <= 64
            && [self.across, self.down]
                .iter()
                .all(|i| (1..=16).contains(i))
            && [self.opacity, self.width, self.coverage, self.warp]
                .iter()
                .all(|i| (0..=100).contains(i))
            && [self.drift_x, self.drift_y, self.shift_x, self.shift_y]
                .iter()
                .all(|i| i.unsigned_abs() <= 4096)
            && matches!(self.grid, 4 | 8 | 16 | 32)
            && self.pixels.len() == self.grid * self.grid
            && self.pixels.iter().all(|i| *i <= 6)
    }
    fn at(&self, mut x: u32, mut y: u32, n: u32) -> i32 {
        for _ in 0..self.rotation {
            (x, y) = (y, n - 1 - x)
        }
        let mut u = (x as f64 + 0.5) * self.across as f64 / n as f64;
        let mut v = (y as f64 + 0.5) * self.down as f64 / n as f64;
        u += self.warp as f64 * 0.005 * (v * TAU).sin();
        v += self.warp as f64 * 0.005 * (u * TAU).sin();
        let row = v.floor() as i32;
        if self.stagger && row & 1 != 0 {
            u += 0.5
        }
        let col = u.floor() as i32;
        let sample = |i: i32, j: i32| {
            hash(
                i.rem_euclid(self.across) as u32,
                j.rem_euclid(self.down) as u32,
                self.seed as u32,
            )
        };
        let h = sample(col, row);
        if self.mark == 1 {
            return self.inks[3];
        }
        if self.coverage == 0 || h % 100 >= self.coverage as u32 && self.mark != 9 {
            return -1;
        }
        let (mut a, b) = (u.rem_euclid(1.), v.rem_euclid(1.));
        if self.mirror && col & 1 != 0 {
            a = (1. - a).min(0.999999)
        }
        let (dx, dy, w) = (
            (2. * a - 1.).abs(),
            (2. * b - 1.).abs(),
            self.width as f64 * 0.01,
        );
        let stop = match self.mark {
            0 => {
                self.pixels[(a * self.grid as f64) as usize % self.grid
                    + self.grid * ((b * self.grid as f64) as usize % self.grid)]
                    as i32
                    - 1
            }
            2 if (a - 0.25 - ((h >> 8) % 50) as f64 * 0.01).powi(2)
                + (b - 0.25 - ((h >> 16) % 50) as f64 * 0.01).powi(2)
                < w * w * 0.25 =>
            {
                2 + (h % 4) as i32
            }
            3 if dx * dx + dy * dy < w * w => {
                if b < 0.4 {
                    4
                } else if b > 0.65 {
                    1
                } else {
                    3
                }
            }
            4 if (b - 0.5 - 0.26 * (a * TAU).sin()).abs() <= w * 0.5 => 3,
            5 if ((dx * dx + b * b).sqrt() - 0.85).abs() < w * 0.65 => 3,
            6 => {
                let over = (col + row) & 1 == 0;
                if (if over { dx } else { dy }) < w {
                    if over {
                        4
                    } else {
                        3
                    }
                } else if (if over { dy } else { dx }) < w {
                    2
                } else {
                    0
                }
            }
            7 if (dx + dy - 1.).abs() < w => 3,
            8 if a < w => 3,
            9 => {
                let ease = |t: f64| t * t * (3. - 2. * t);
                let t = ease(u.rem_euclid(1.));
                let r = ease(b);
                let line = |y| {
                    ((sample(col, y) % 1024) as f64 * (1. - t)
                        + (sample(col + 1, y) % 1024) as f64 * t)
                        / 1023.
                };
                let noise = line(row) * (1. - r) + line(row + 1) * r;
                if noise < 1. - self.coverage as f64 * 0.01 {
                    -1
                } else {
                    ((noise * (3. + 5. * w)) as i32).min(5)
                }
            }
            10 => {
                if a < w || b < w {
                    0
                } else if b < w + 0.2 {
                    4
                } else if b > 0.8 {
                    1
                } else {
                    2 + (h % 2) as i32
                }
            }
            11 if (a + b).rem_euclid(1.) <= w || (a - b).rem_euclid(1.) <= w * 0.5 => 3,
            _ => -1,
        };
        if stop < 0 {
            -1
        } else {
            self.inks[stop as usize]
        }
    }
}
pub struct Paint<'a> {
    a: &'a Art,
    layers: Vec<(&'a Pattern, Vec<i32>)>,
    cut: Vec<u32>,
    light: [f64; 4],
    n: u32,
    seed: u32,
    frames: u32,
}
impl Art {
    pub fn check(&self) -> Res<()> {
        if self.contour > 4
            || self.screen > 4
            || !(1..=8).contains(&self.repeats)
            || self.inset > 32
            || self.depth > 32
            || self.line > 32
            || self.bevel > 32
            || !(1..=16).contains(&self.block)
            || self.profile.iter().any(|x| *x > 8)
            || [self.relief, self.remap, self.dither]
                .iter()
                .any(|i| !(0..=100).contains(i))
            || self.layers.len() > 32
            || self.layers.iter().any(|l| !l.valid())
        {
            return Err("Invalid pattern, palette or contour.".into());
        }
        Ok(())
    }
    pub fn prepare(&self, n: u32, seed: u32, frames: u32) -> Paint<'_> {
        let layers = self
            .layers
            .iter()
            .filter(|l| l.visible && l.opacity > 0)
            .map(|l| (l, (0..n * n).map(|i| l.at(i % n, i / n, n)).collect()))
            .collect();
        let cut = (0..n)
            .map(|x| {
                let t = ((x as f64 + 0.5) * self.repeats as f64 / n as f64).fract();
                let f = match self.contour {
                    1 => 0.5 + 0.5 * (t * TAU).cos(),
                    2 => (2. * t - 1.).abs(),
                    3 => (hash(x * 8 * self.repeats / n, 91, seed) % 100) as f64 / 100.,
                    4 => self.profile[(16. * t) as usize] as f64 / 8.,
                    _ => 0.,
                };
                (self.inset + (f * self.depth as f64).round_ties_even() as u32).min(n / 2 - 1)
            })
            .collect();
        Paint {
            a: self,
            layers,
            cut,
            light: std::array::from_fn(|i| {
                (i as f64 * 90. - 90. - self.angle as f64)
                    .to_radians()
                    .cos()
            }),
            n,
            seed,
            frames,
        }
    }
}
impl Paint<'_> {
    pub fn paint(
        &self,
        mut c: Rgba<u8>,
        [x, y, f]: [u32; 3],
        mask: u8,
        mut land: bool,
    ) -> Rgba<u8> {
        let n = self.n;
        let a = self.a;
        let (side, d) = [y, n - 1 - x, n - 1 - y, x]
            .into_iter()
            .enumerate()
            .filter(|(i, _)| mask & (1 << (2 * i)) == 0)
            .min_by_key(|p| p.1)
            .unwrap_or((0, n));
        let along = if side % 2 == 0 { x } else { y };
        let trim = self.cut[along as usize];
        let band = d.saturating_sub(trim);
        if land && d < trim {
            land = false;
            c = color(-1)
        }
        for (l, pattern) in &self.layers {
            if l.zone != 8 && (l.zone == 7) == land {
                continue;
            }
            let rim = (2..=6).contains(&l.zone);
            if rim
                && (band < l.inset
                    || band >= l.inset + l.band
                    || l.zone >= 3 && l.zone as usize != side + 3)
                || l.zone == 1 && band < l.band
            {
                continue;
            }
            let (u, v) = if rim && l.follow_edge {
                (along, band - l.inset)
            } else {
                (x, y)
            };
            let wrap = |i: u32, shift: i32, drift: i32| {
                (i as i32 - shift - drift * f as i32 / self.frames as i32).rem_euclid(n as i32)
                    as usize
            };
            let b =
                pattern[wrap(u, l.shift_x, l.drift_x) + n as usize * wrap(v, l.shift_y, l.drift_y)];
            if b < 0 {
                continue;
            }
            if l.blend == 6 {
                if hash(x, y, l.seed as u32) % 100 < l.opacity as u32 {
                    c = color(-1)
                }
            } else {
                c = mix(c, color(b), l.opacity, [0, 1, 2, 3, 7, 8][l.blend as usize])
            }
        }
        if c[3] == 0 {
            return c;
        }
        if land && d < n {
            if band < a.line {
                c = color(a.ink)
            } else if band < a.line + a.bevel {
                let light = self.light[side];
                c = mix(
                    c,
                    color(if light < 0. { a.shade } else { a.light }),
                    (light.abs() * a.relief as f64 * (1. - (band - a.line) as f64 / a.bevel as f64))
                        as i32,
                    0,
                )
            }
        }
        if a.remap > 0 {
            let (u, v) = (x / a.block, y / a.block);
            let offset = match a.screen {
                1 => {
                    ([
                        0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.,
                    ][(u % 4 + v % 4 * 4) as usize]
                        - 7.5)
                        / 16.
                }
                2 => ((u % 2 + v % 2) as f64 - 1.) * 0.5,
                3 => ((u + v) % 4) as f64 / 4. - 0.375,
                4 => (hash(u, v, self.seed) % 101) as f64 * 0.01 - 0.5,
                _ => 0.,
            };
            let lum = (c[0] as f64 * 3. + c[1] as f64 * 6. + c[2] as f64) / 510.;
            c = mix(
                c,
                color(a.palette[((lum + 0.5 + offset * a.dither as f64 * 0.02) as usize).min(5)]),
                a.remap,
                0,
            )
        }
        c
    }
}
