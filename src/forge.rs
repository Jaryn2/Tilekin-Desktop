// The Classic editor works in a 16-pixel pattern space. Each material is
// regenerated from its seed, then sampled at the project's output resolution.
use crate::core::*;
use image::RgbaImage;
use serde::Deserialize;
use std::sync::OnceLock;
#[derive(Deserialize)]
struct Library {
    presets: [[i32; 6]; 12],
    ramps: Vec<[i32; 6]>,
    edges: [usize; 8],
    accents: [usize; 12],
    stamps: Vec<Vec<String>>,
    ember: [i32; 6],
    rift: [i32; 6],
}
fn library() -> &'static Library {
    static LIB: OnceLock<Library> = OnceLock::new();
    LIB.get_or_init(|| {
        serde_json::from_str(include_str!("../ui/classic.json")).expect("bundled classic settings")
    })
}
type Tile = [i32; 256];
type Ramp = [i32; 6];
fn h(x: i32, y: i32, seed: i32) -> i32 {
    hash(x as u32, y as u32, seed as u32) as i32
}
fn dot(a: &mut Tile, x: i32, y: i32, c: i32) {
    if (0..16).contains(&x) && (0..16).contains(&y) {
        a[(x + y * 16) as usize] = c
    }
}
fn line(a: &mut Tile, x: i32, y: i32, len: i32, c: i32) {
    for i in 0..len {
        dot(a, x + i, y, c)
    }
}
fn stone(x: i32, y: i32, w: i32, b: i32, t: i32, chip: i32) -> i32 {
    if x == 0 || y == 0 || x == 1 && y == 1 && chip % 3 == 0 {
        0
    } else if y == b - 1 || x == w - 1 {
        1
    } else if y == 1 || x == 1 {
        t + 1
    } else {
        t
    }
}
fn texture(id: i32, p: Ramp, seed: i32, time: i32) -> Tile {
    let mut a = [p[3]; 256];
    for y in 0..16 {
        for x in 0..16 {
            let n = h(x, y, seed);
            let mut v = 3;
            match id {
                0..=10 => {
                    if h((x + y % 2) / 4, y / 3, seed) % 9 == 0 && n % 4 != 0 {
                        v = if id == 5 { 4 } else { 2 }
                    }
                    if id == 8 && n % 4 == 0 {
                        v = n % 3 + 1
                    }
                    if id == 9 && (y == 4 || y == 12) && n % 3 != 0 {
                        v = 2
                    }
                }
                11 => {
                    if matches!((x + y) % 16, 0 | 3 | 4) {
                        v = 4
                    }
                    if (x + y * 2) % 16 == 11 && x < 9 {
                        v = 2
                    }
                }
                12 | 15 => {
                    let b = (y + 1) % 16;
                    let (yy, w) = if b < 6 {
                        (0, 6)
                    } else if b < 11 {
                        (6, 10)
                    } else {
                        (11, 8)
                    };
                    let u = (x + if yy == 6 { 4 } else { 0 }) % 16;
                    let z = h(i32::from(u >= w), yy, seed);
                    v = stone(
                        if u < w { u } else { u - w },
                        b - yy,
                        if u < w { w } else { 16 - w },
                        if yy == 0 { 6 } else { 5 },
                        z % 2 + 2,
                        z,
                    );
                    if v == 0 && id == 15 && n % 4 == 0 {
                        v = 1
                    }
                }
                13 => {
                    v = stone(x % 8, y % 8, 8, 8, 3, 1);
                    if v == 3 && (x + y) % 13 == 0 && n % 2 == 0 {
                        v = 2
                    }
                }
                14 => {
                    v = if (x + 4 * (y / 4 % 2)) % 8 == 0 {
                        0
                    } else {
                        [0, 4, 3, 2][y as usize % 4]
                    };
                    if v == 3 && n % 7 == 0 {
                        v = 2
                    }
                }
                16 | 17 => {
                    let (u, t) = if id == 17 && (x / 8 + y / 8) % 2 == 1 {
                        (y, x)
                    } else {
                        (x, y)
                    };
                    let k = if id == 16 {
                        (u + y / 4 * 5) % 16
                    } else {
                        u % 8
                    };
                    v = if k == 0 || t % 4 == 0 {
                        0
                    } else if t % 4 == 1 {
                        4
                    } else {
                        3
                    };
                    if v == 3 && (h(u / 3, t, seed) % 3 == 0 || k == 1) {
                        v = 2
                    }
                    if k == 2 && t % 4 == 2 {
                        v = 1
                    }
                }
                20 | 22 => {
                    let (mut first, mut second) = (999, 999);
                    for (u, t) in [(2, 1), (11, 3), (5, 6), (14, 9), (2, 12), (8, 13)] {
                        let d = |i: i32| i.abs().min(16 - i.abs()).pow(2);
                        let dist = d(x - u) + d(y - t);
                        if dist < first {
                            second = first;
                            first = dist
                        } else {
                            second = second.min(dist)
                        }
                    }
                    v = match second - first {
                        0..=5 => {
                            if (x / 4 + y / 4 + time) % 4 == 1 {
                                5
                            } else {
                                4
                            }
                        }
                        6..=13 => 3,
                        14..=21 => 2,
                        _ if n % 5 == 0 => 2,
                        _ => 1,
                    };
                }
                _ => {}
            }
            dot(&mut a, x, y, p[v as usize])
        }
    }
    if id <= 11 {
        for j in 0..if id == 8 { 15 } else { 7 } {
            let n = h(j, 63, seed);
            let x = 1 + n % 13;
            let y = 2 + n / 13 % 13;
            if id < 5 {
                line(&mut a, x - 1, y, 3, p[2]);
                dot(&mut a, x, y - 1, p[2]);
                dot(&mut a, x - 1, y - 1, p[4]);
                dot(&mut a, x + 1, y - 2, p[if j % 3 == 0 { 5 } else { 4 }]);
                if n % 3 == 0 {
                    dot(&mut a, x + 1, y - 1, p[4])
                }
            } else {
                line(&mut a, x, y, 1 + n % 3, p[2]);
                line(&mut a, x, y + 1, 1 + n % 2, p[4]);
                if id == 8 || id == 10 {
                    dot(&mut a, x, y, p[1])
                }
            }
        }
    } else if id >= 18 {
        for j in 0..2 + seed % 5 {
            let n = h(j, 41, seed);
            let phase = (time + j) % 4;
            let x = 1 + n % 10;
            let y = 1 + n / 17 % 13;
            if id == 20 || id == 22 {
                if phase < 2 {
                    dot(&mut a, x, y - phase, p[5]);
                    dot(&mut a, x + 1, y, p[4])
                }
                continue;
            }
            let w = [2, 3, 5, 3][phase as usize];
            let m = x + i32::from(phase == 1);
            if j % 2 == 0 {
                line(&mut a, m, y, w + 1, p[2])
            } else {
                line(&mut a, m - 1, y + 1, w + 1, p[2]);
                line(
                    &mut a,
                    m,
                    y,
                    w,
                    p[if j % 3 == 0 && phase == 2 { 5 } else { 4 }],
                );
                dot(&mut a, m + w, y - 1, p[4])
            }
        }
    }
    a
}
fn distance(mask: u8, x: i32, y: i32) -> (i32, bool, bool) {
    let dx = x.min(15 - x);
    let dy = y.min(15 - y);
    let wall = mask & if x < 8 { 64 } else { 4 } == 0;
    let cap = mask & if y < 8 { 1 } else { 16 } == 0;
    let corner = match (x < 8, y < 8) {
        (true, true) => 128,
        (true, false) => 32,
        (false, true) => 2,
        _ => 8,
    };
    let d = match (wall, cap) {
        (true, true) => dx.min(dy).min(dx + dy - 3),
        (true, false) => dx,
        (false, true) => dy,
        _ if mask & corner != 0 => 32,
        _ => return (dx.max(dy) + (dx.min(dy) + 1) / 2, y >= 8, y < 8),
    };
    (
        d,
        y >= 8 && cap && (!wall || dy <= dx + 2),
        y < 8 && cap && (!wall || dy <= dx),
    )
}
fn adjust(c: i32, degrees: i32, sat: i32, dark: i32) -> i32 {
    let (r, g, b) = ((c >> 16) as f64, (c >> 8 & 255) as f64, (c & 255) as f64);
    let v = r.max(g).max(b);
    let d = v - r.min(g).min(b);
    let h = if d == 0. {
        0.
    } else if v == r {
        (g - b) / d
    } else if v == g {
        (b - r) / d + 2.
    } else {
        (r - g) / d + 4.
    };
    let h = (h + degrees as f64 / 60. + 18.).rem_euclid(6.);
    let s = if v == 0. {
        0.
    } else {
        (d / v * (1. + sat as f64 * 0.01)).clamp(0., 1.)
    };
    let v = if dark >= 0 {
        v * (1. - dark as f64 * 0.01).max(0.)
    } else {
        v + (255. - v) * (-dark as f64 * 0.01).min(1.)
    };
    let x = v * (1. - s);
    let y = v * (1. - s * h.fract());
    let z = v * (1. - s * (1. - h.fract()));
    let [r, g, b] = match h as i32 {
        0 => [v, z, x],
        1 => [y, v, x],
        2 => [x, v, z],
        3 => [x, y, v],
        4 => [z, x, v],
        _ => [v, x, y],
    };
    (r.round() as i32) << 16 | (g.round() as i32) << 8 | b.round() as i32
}
struct Forge {
    ids: [i32; 4],
    inks: [Ramp; 4],
    seed: i32,
    density: i32,
    depth: i32,
    rough: i32,
    trim: bool,
    back: bool,
}
impl Forge {
    fn new(p: &Project) -> Self {
        let w = &p.studio.work;
        let lib = library();
        let k = p.preset.min(11);
        let row = lib.presets[k];
        let ids: [i32; 4] =
            std::array::from_fn(|i| w.num(&format!("material{i}"), row[i], 0, [23, 7, 11, 23][i]));
        let inks = std::array::from_fn(|i| {
            let ramp = match i {
                1 if k == 10 && ids[1] == 4 => lib.rift,
                2 if k == 2 && ids[2] == 6 => lib.ember,
                1 => lib.ramps[lib.edges[ids[i] as usize]],
                2 => lib.ramps[lib.accents[ids[i] as usize]],
                _ => lib.ramps[ids[i] as usize],
            };
            let setting =
                |key: &str| w.v(&format!("ink{i}{key}"), 0) + w.v(&format!("ink4{key}"), 0);
            std::array::from_fn(|j| {
                adjust(
                    w.num(&format!("ink{i}stop{j}"), ramp[j], 0, 0xffffff),
                    setting("hue") + if k == 6 { 22 } else { 0 },
                    setting("sat"),
                    setting("dark") + if k == 6 { 13 } else { 0 },
                )
            })
        });
        Self {
            ids,
            inks,
            seed: p.seed as i32,
            density: if w.flag("hideAccent") {
                0
            } else {
                w.num("accents", row[4], 0, 100)
            },
            depth: w.num("depth", row[5], 1, 12),
            rough: w.num("roughness", 45, 0, 100),
            trim: !w.flag("hideEdge"),
            back: !p.transparent,
        }
    }
    fn stamp(&self, a: &mut Tile, seed: i32, time: i32, mask: u8) {
        if seed % 100 >= self.density {
            return;
        }
        let detail = self.ids[2];
        let rows = &library().stamps[detail as usize];
        let land = self.inks[0];
        let Some((x, mut y)) = (0..20).find_map(|i| {
            let r = h(i, 77, seed);
            let (x, y) = (4 + r % 8, 4 + r / 9 % 8);
            let (d, south, _) = distance(mask, x, y);
            (d >= if !self.trim {
                3
            } else if south {
                self.depth + 5
            } else {
                5 + (self.depth + 1) / 2
            })
            .then_some((x, y))
        }) else {
            return;
        };
        if detail == 10 {
            for j in -2i32..=2 {
                let w = 4 - j.abs();
                line(a, x - w, y + j + 2, 2 * w + 1, land[1]);
                line(
                    a,
                    x - w,
                    y + j + 1,
                    2 * w + 1,
                    land[if j < 1 { 4 } else { 2 }],
                )
            }
            y -= 1
        }
        for (j, row) in rows.iter().enumerate() {
            for (i, c) in row.bytes().enumerate() {
                if c == b'.' {
                    continue;
                }
                let mut v = (c - b'0') as usize;
                if detail == 7 {
                    v = v.saturating_sub((time - 2).unsigned_abs() as usize).max(1)
                }
                dot(
                    a,
                    x + i as i32 - row.len() as i32 / 2,
                    y + j as i32 - rows.len() as i32 / 2,
                    if detail <= 2 && j >= 3 {
                        land[v]
                    } else {
                        self.inks[2][v]
                    },
                )
            }
        }
    }
    fn tile(&self, k: i32, f: i32, mask: u8) -> Tile {
        let [land, edge, _, back] = self.inks;
        let [surface, border, _, ground] = self.ids;
        let below = if self.back {
            texture(ground, back, h(k, 91, self.seed), f)
        } else {
            [-1; 256]
        };
        if k >= 56 {
            return below;
        }
        let seed = h(k, 36, self.seed);
        let mut a = texture(surface, land, seed, f);
        if mask != 255 && self.trim {
            for y in 0..16 {
                for x in 0..16 {
                    let i = (y * 16 + x) as usize;
                    let (d, south, north) = distance(mask, x, y);
                    let rnd = h(x, y, self.seed) as usize;
                    let grain = h((x + 1) % 16 / 2, (y + 1) % 16 / 2, self.seed) as usize;
                    let w = if south {
                        self.depth + 1
                    } else {
                        ((self.depth + 1) / 2).max(1)
                    };
                    if d < 1 {
                        a[i] = below[i];
                        if d == 0 && self.back && ground >= 18 && ground != 20 && ground != 22 {
                            a[i] = back[if (rnd + f as usize).is_multiple_of(5) {
                                5
                            } else {
                                4
                            }]
                        }
                        if d == 0 && border == 2 {
                            a[i] = edge[if (grain + f as usize) % 4 == 1 { 5 } else { 4 }]
                        }
                        continue;
                    }
                    let b = d - i32::from(grain % 100 < self.rough as usize);
                    a[i] = match border {
                        0 if d <= w => {
                            edge[if north {
                                4
                            } else if south {
                                1
                            } else {
                                2
                            }]
                        }
                        1 if d == 1 => {
                            if north {
                                land[1]
                            } else {
                                edge[0]
                            }
                        }
                        1 if south && b < w => {
                            edge[if grain.is_multiple_of(4) {
                                1
                            } else {
                                rnd % 3 + 2
                            }]
                        }
                        1 if b == w && south => land[0],
                        1 if b <= w + 1 => {
                            land[if north {
                                5
                            } else if south {
                                2
                            } else {
                                1
                            }]
                        }
                        1 if b == w + 2 && !north => {
                            land[if rnd.is_multiple_of(2) { 2 } else { 4 }]
                        }
                        2 if b <= w => {
                            edge[if d == 1 {
                                1
                            } else if (grain + f as usize).is_multiple_of(4) {
                                5
                            } else {
                                4
                            }]
                        }
                        2 if b == w + 1 => edge[3],
                        3 if d == 1 || d == w + 2 => edge[0],
                        3 if d <= w + 1 => {
                            edge[if (if north || south { x } else { y }) % 5 == 0 {
                                1
                            } else if d == 2 {
                                4
                            } else {
                                3
                            }]
                        }
                        4 if b <= w => edge[if d == 1 { 5 } else { rnd % 2 + 3 }],
                        4 if b <= w + 1 => edge[1],
                        5 if b <= w + 1 => {
                            edge[if d == 1 {
                                1
                            } else if b < w {
                                2
                            } else {
                                5
                            }]
                        }
                        6 if d <= w => edge[if d == 1 { 0 } else { 1 }],
                        6 if d == w + 1 => land[if north { 5 } else { 2 }],
                        7 if b <= w => edge[if d == 1 { 2 } else { rnd % 2 + 3 }],
                        7 if b == w + 1 => edge[5],
                        _ => a[i],
                    };
                }
            }
        }
        self.stamp(&mut a, seed, f, mask);
        a
    }
}
pub fn atlas(p: &Project) -> RgbaImage {
    let forge = Forge::new(p);
    let ms = masks();
    let mut a = RgbaImage::new(128, 512);
    for f in 0..4 {
        for k in 0..64 {
            let tile = if p.studio.work.flag("hideSurface") && k < 56 {
                if p.transparent {
                    [-1; 256]
                } else {
                    texture(forge.ids[3], forge.inks[3], h(k, 91, forge.seed), f)
                }
            } else {
                forge.tile(k, f, ms.get(k as usize).copied().unwrap_or(255))
            };
            for (i, c) in tile.into_iter().enumerate() {
                a.put_pixel(
                    (k % 8 * 16) as u32 + i as u32 % 16,
                    ((k / 8 + f * 8) * 16) as u32 + i as u32 / 16,
                    color(c),
                )
            }
        }
    }
    a
}
#[test]
fn classic_reference_pixels() {
    for (i, data) in ART.iter().enumerate() {
        let p = Project {
            preset: i,
            seed: 72 + i as u32 * 37,
            ..Project::default()
        };
        let a = atlas(&p);
        let b = image::load_from_memory(data).unwrap().into_rgba8();
        let delta = b
            .enumerate_pixels()
            .filter(|(x, y, c)| a.get_pixel(*x, *y) != *c)
            .count();
        assert_eq!(delta, 0, "Preset {i}")
    }
}

#[test]
#[ignore = "Regenerate the bundled material thumbnails after changing the Classic library"]
fn generate_picker() {
    let mut img = RgbaImage::new(16, 44 * 16);
    let mut p = Project::default();
    for j in 0..44 {
        let row = if j < 24 {
            0
        } else if j < 32 {
            1
        } else {
            2
        };
        let id = if j < 24 {
            j
        } else if j < 32 {
            j - 24
        } else {
            j - 32
        };
        p.studio.work.values.insert(format!("material{row}"), id);
        let mut forge = Forge::new(&p);
        forge.density = if row == 2 { 100 } else { 0 };
        let a = forge.tile(0, 0, if row == 1 { 7 } else { 255 });
        for (i, c) in a.into_iter().enumerate() {
            img.put_pixel(i as u32 % 16, j as u32 * 16 + i as u32 / 16, color(c))
        }
    }
    img.save("ui/picker.png").unwrap()
}

pub fn unity_parts(p: &Project) -> Vec<serde_json::Value> {
    let w = &p.studio.work;
    if p.preset >= 12
        || p.studio.get("catalog") != 0
        || !p.source.is_empty()
        || !w.sequence.is_empty()
        || w.flag("recipe")
        || p.legacy.is_some() && !w.flag("classic")
    {
        return vec![];
    }
    let f = Forge::new(p);
    [3, 0, 1, 2]
        .into_iter()
        .map(|i| {
            serde_json::json!({
            "type":([1,4,9,0][i]),"choice":f.ids[i],"classic":true,
            "colors":f.inks[i],"visible":([!w.flag("hideSurface"),f.trim,f.density>0,f.back][i]),
            "locked":w.flag(&format!("lock{i}")),"width":if i==1{f.depth}else{2},
            "roughness":f.rough,"density":if i==2{f.density}else{35},"opacity":100
            })
        })
        .collect()
}

pub fn import_classic(p: &mut Project, parts: &[serde_json::Value]) -> Res<()> {
    if parts.first().is_none_or(|x| x["classic"] != true) {
        return Ok(());
    }
    if parts.len() < 4 {
        return Err("A Classic design requires four artwork layers.".into());
    }
    let w = &mut p.studio.work.values;
    w.insert("classic".into(), 1);
    p.preset = 0;
    for (row, i) in [3, 0, 1, 2].into_iter().enumerate() {
        let part = &parts[row];
        if part["classic"] != true || part["type"] != [1, 4, 9, 0][i] {
            return Err("Unexpected Classic layer order.".into());
        }
        let ink: [i32; 6] = serde_json::from_value(part["colors"].clone()).map_err(err)?;
        for (j, c) in ink.into_iter().enumerate() {
            w.insert(format!("ink{i}stop{j}"), c);
        }
        w.insert(
            format!("material{i}"),
            part["choice"].as_i64().unwrap_or(0) as i32,
        );
        w.insert(format!("lock{i}"), i32::from(part["locked"] == true));
        let hidden = part["visible"] == false;
        if i == 3 {
            p.transparent = hidden
        } else {
            w.insert(
                ["hideSurface", "hideEdge", "hideAccent"][i].into(),
                i32::from(hidden),
            );
        }
    }
    w.insert(
        "depth".into(),
        parts[2]["width"].as_i64().unwrap_or(3) as i32,
    );
    w.insert(
        "roughness".into(),
        parts[2]["roughness"].as_i64().unwrap_or(45) as i32,
    );
    w.insert(
        "accents".into(),
        parts[3]["density"].as_i64().unwrap_or(35) as i32,
    );
    Ok(())
}
#[test]
fn classic_editable_roundtrip() {
    for i in 0..12 {
        let mut p = Project {
            preset: i,
            seed: 72 + i as u32 * 37,
            ..Default::default()
        };
        let values = &mut p.studio.work.values;
        values.insert("classic".into(), 1);
        values.insert("ink0stop3".into(), 0xa14e12);
        values.insert("ink2dark".into(), 22);
        let b = crate::work::blueprint(&p);
        let q = Project::read(b).unwrap();
        assert_eq!(
            q.studio.work.v("ink0stop3", 0),
            if i == 6 {
                adjust(0xa14e12, 22, 0, 13)
            } else {
                0xa14e12
            }
        );
        assert!(q.atlas() == p.atlas(), "Reopened Classic preset {i}");
    }
}
