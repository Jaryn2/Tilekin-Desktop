use crate::{core::*, studio::mix};
use image::RgbaImage;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Pair {
    pub a: usize,
    pub b: usize,
    pub width: u32,
    pub amount: u32,
    pub edge: u8,
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Junction {
    pub surfaces: Vec<Vec<i32>>,
    pub pairs: Vec<Pair>,
    pub map: Vec<usize>,
    pub sides: bool,
    pub fps: u8,
}
impl Junction {
    pub fn check(&self, n: u32) -> Res<()> {
        let len = self.surfaces.len();
        if len > 8
            || self.surfaces.iter().any(|a| {
                a.len() != n.pow(2) as usize || a.iter().any(|&v| !(-1..=0xffffff).contains(&v))
            })
            || self.pairs.len() > 28
            || self.pairs.iter().any(|r| {
                r.a >= len
                    || r.b >= len
                    || r.a == r.b
                    || r.width > 64
                    || r.amount > 100
                    || r.edge > 6
            })
            || (!self.map.is_empty()
                && (self.map.len() != 49 || self.map.iter().any(|&k| k >= len)))
            || self.fps > 60
        {
            return Err("Invalid transition surface, pair or test map.".into());
        }
        Ok(())
    }
    pub fn render(&self, n: u32, t: u32) -> RgbaImage {
        let mut out = RgbaImage::new(n * 7, n * 7);
        if self.surfaces.is_empty() {
            return out;
        }
        let read = |x: i32, y: i32, def: usize| {
            if (0..7).contains(&x) && (0..7).contains(&y) {
                self.map
                    .get((y * 7 + x) as usize)
                    .copied()
                    .unwrap_or_else(|| {
                        (x as usize * self.surfaces.len() / 7).min(self.surfaces.len() - 1)
                    })
            } else {
                def
            }
        };
        for y in 0..7i32 {
            for x in 0..7i32 {
                let base = read(x, y, 0);
                let dirs = [
                    (0, -1),
                    (1, -1),
                    (1, 0),
                    (1, 1),
                    (0, 1),
                    (-1, 1),
                    (-1, 0),
                    (-1, -1),
                ];
                let around = dirs.map(|(dx, dy)| read(x + dx, y + dy, base));
                let rules = around.map(|k| {
                    self.pairs
                        .iter()
                        .find(|r| (r.a == base && r.b == k) || (r.b == base && r.a == k))
                });
                for v in 0..n {
                    for u in 0..n {
                        let i = (v * n + u) as usize;
                        let mut c = color(self.surfaces[base][i]);
                        for (j, (dx, dy)) in dirs.iter().copied().enumerate() {
                            let Some(r) = rules[j] else { continue };
                            let k = around[j];
                            if r.edge == 6
                                || c[3] == 0
                                || j % 2 == 1
                                    && (self.sides
                                        || around[(j + 7) % 8] == k
                                        || around[(j + 1) % 8] == k)
                            {
                                continue;
                            }
                            let offset = |a, d| {
                                if d < 0 {
                                    a
                                } else if d > 0 {
                                    n - 1 - a
                                } else {
                                    0
                                }
                            };
                            let d = offset(u, dx) + offset(v, dy);
                            if d >= r.width || self.surfaces[k][i] < 0 {
                                continue;
                            }
                            let h = hash(u, v, (r.a * 47 + r.b) as u32);
                            let mut strength = r.amount * (r.width - d) / r.width;
                            let other = match r.edge {
                                1 => {
                                    if h.is_multiple_of(2) {
                                        0x70a440
                                    } else {
                                        0x485f32
                                    }
                                }
                                2 => {
                                    if (h + t % 4).is_multiple_of(4) {
                                        0xd7ffff
                                    } else {
                                        0x80d8de
                                    }
                                }
                                3 => 0x684637,
                                4 => 0x233753,
                                _ => {
                                    if r.edge == 0 {
                                        strength = if h % 100 < strength { 100 } else { 0 }
                                    }
                                    self.surfaces[k][i]
                                }
                            };
                            c = mix(c, color(other), strength as i32, 0);
                        }
                        out.put_pixel(x as u32 * n + u, y as u32 * n + v, c);
                    }
                }
            }
        }
        out
    }
}

#[test]
fn joins_and_boundaries() {
    let mut j = Junction {
        surfaces: vec![vec![0; 64], vec![0xffffff; 64]],
        pairs: vec![Pair {
            a: 0,
            b: 1,
            width: 2,
            amount: 100,
            edge: 5,
        }],
        ..Default::default()
    };
    j.check(8).unwrap();
    let img = j.render(8, 0);
    assert_eq!(*img.get_pixel(31, 2), color(0xffffff));
    assert_eq!(*img.get_pixel(29, 2), color(0));
    j.pairs[0].edge = 2;
    assert_ne!(j.render(8, 0), j.render(8, 1));
    j.pairs[0].a = 2;
    assert!(j.check(8).is_err());
}
