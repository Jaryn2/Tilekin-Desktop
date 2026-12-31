use crate::core::*;
use image::RgbaImage;
use serde_json::{json, Value};

const PAINT: [i32; 10] = [
    0x245286, 0x46a9bc, 0xdab267, 0x79b05b, 0x37674c, 0x81828c, 0xdfeff6, 0x428fa9, 0xc38148,
    0xac5038,
];
fn noise(x: i32, y: i32, g: i32, s: u32) -> f32 {
    let [a, b] = [x, y].map(|v| v.div_euclid(g));
    let [u, v] = [x, y].map(|i| {
        let t = i.rem_euclid(g) as f32 / g as f32;
        t * t * (3. - 2. * t)
    });
    let row = |j: i32| {
        let sample = |i: i32| (hash(i as u32, j as u32, s) % 1001) as f32 / 10.;
        sample(a) * (1. - u) + sample(a + 1) * u
    };
    row(b) * (1. - v) + row(b + 1) * v
}
pub struct Region {
    pub img: RgbaImage,
    pub data: Value,
}
pub fn region(p: &Project) -> Region {
    let w = &p.studio.work;
    let v = |k, d| w.num(k, d, 0, 100);
    let g = w.num("span", 32, 8, 96);
    let seed = w.v("worldSeed", 1634) as u32;
    let x0 = w.num("cx", 0, -16000000, 16000000);
    let y0 = w.num("cy", 0, -16000000, 16000000);
    let scale = w.num("continent", 14, 4, 64);
    let step = w.num("roadGap", 24, 8, 64);
    let sea = v("sea", 39) as f32;
    let frost = v("summit", 74) as f32;
    let biome = w.num("biome", 0, 0, 3);
    let classify = |x: i32, y: i32| -> u8 {
        if let Some(k) = w.terrain.get(&format!("{x},{y}")) {
            return *k;
        }
        let mut h = noise(x, y, scale, seed) * 0.63
            + noise(x, y, scale / 2, seed ^ 65) * 0.26
            + noise(x, y, 3, seed ^ 43) * 0.11;
        if w.flag("island") {
            let r = (x as f64).hypot(y as f64) / scale as f64;
            h += 32. - (r * 38.) as f32;
        }
        if h < sea - 10. {
            return 0;
        }
        if h < sea {
            return 1;
        }
        let road = x.rem_euclid(step) == 0 || y.rem_euclid(step) == 0;
        if road && w.flag("roads") {
            if x.rem_euclid(step) == 0
                && y.rem_euclid(step) == 0
                && hash(x as u32, y as u32, seed ^ 7) % 100 < v("towns", 80) as u32
            {
                return 9;
            }
            return 8;
        }
        if (noise(x, y, scale + 7, seed ^ 17) - 50.).abs() < v("river", 3) as f32 {
            return 7;
        }
        if h < sea + 5. {
            return 2;
        }
        if h > frost + 8. {
            return 6;
        }
        if h > frost {
            return 5;
        }
        let rain = noise(x, y, scale + 2, seed ^ 80);
        match biome {
            1 => 2,
            2 => 4,
            3 => 6,
            _ => {
                if rain < 20. {
                    2
                } else if rain > 58. {
                    4
                } else {
                    3
                }
            }
        }
    };
    let mut data = vec![];
    let mut counts = [0; 10];
    let mut img = RgbaImage::new(g as u32 * 8, g as u32 * 8);
    let workers = if g >= 64 {
        std::thread::available_parallelism().map_or(1, |n| n.get().min(4))
    } else {
        1
    };
    let grid = classify_grid(g, workers, |i, j| classify(x0 + i - g / 2, y0 + j - g / 2));
    let get = |i: i32, j: i32| grid[((j + 1) * (g + 2) + i + 1) as usize];
    for j in 0..g {
        for i in 0..g {
            let id = get(i, j);
            data.push(id);
            counts[id as usize] += 1;
            let h = hash((x0 + i - g / 2) as u32, (y0 + j - g / 2) as u32, seed);
            for y in 0..8u32 {
                for x in 0..8u32 {
                    let a = hash(x, y, h);
                    let mut c = shift(color(PAINT[id as usize]), (a % 17) as i32 - 8);
                    if y == 0 && get(i, j - 1) != id || x == 0 && get(i - 1, j) != id {
                        c = shift(c, 24)
                    }
                    if y == 7 && get(i, j + 1) != id || x == 7 && get(i + 1, j) != id {
                        c = shift(c, -25)
                    }
                    let d = x.abs_diff(4);
                    match id {
                        0 | 1 | 7 if y == h % 4 + 2 && d <= 1 => c = shift(c, 36),
                        4 if y > 0 && y < 7 && d <= y / 2 => {
                            c = shift(color(0x234e40), if x < 4 { 25 } else { 0 })
                        }
                        5 | 6 if y > 0 && d <= y / 2 => {
                            c = if y < 4 {
                                color(0xf8fbef)
                            } else if x <= 4 {
                                color(0x9899a6)
                            } else {
                                color(0x5b5263)
                            }
                        }
                        9 => {
                            c = color(if y < 4 && d > y {
                                0x78a75d
                            } else if y < 5 {
                                0x933332
                            } else if d == 0 {
                                0x412625
                            } else {
                                0xeeb777
                            })
                        }
                        _ => {}
                    }
                    img.put_pixel(i as u32 * 8 + x, j as u32 * 8 + y, c)
                }
            }
        }
    }
    Region {
        img,
        data: json!({"size":g,"origin":[x0-g/2,y0-g/2],"cells":data,"counts":counts,"legend":["Ocean","Shallows","Sand","Grass","Forest","Stone","Snow","River","Road","Village"],"seed":seed}),
    }
}
pub fn building(p: &Project) -> RgbaImage {
    let w = &p.studio.work;
    let n = p.size;
    let width = w.num("houseWidth", 7, 3, 16) as u32;
    let floors = w.num("floors", 3, 1, 12) as u32;
    let roof = w.v("roof", 0);
    let seed = w.v("houseSeed", 42) as u32;
    let wall = color(w.v("wallInk", 0xd19966));
    let tile = color(w.v("roofInk", 0x984451));
    let gap = w.num("windowGap", 1, 1, 4) as u32;
    let door = w.num("door", 50, 0, 100) as u32 * (width - 1) / 100;
    let mut img = RgbaImage::new(width * n, (floors + 2) * n);
    for (x, y, c) in img.enumerate_pixels_mut() {
        let (a, b) = (x % n, y % n);
        let d = x.min(width * n - 1 - x);
        let level = match roof {
            1 => n,
            2 => n - x / width,
            3 => n.saturating_sub(d / 2),
            _ => n * 2 - 4 * d / width,
        };
        if y < level {
            continue;
        }
        let h = hash(x / n, y / n, seed);
        let trim = color(0x482c34);
        *c = if y < 2 * n {
            if y == level || y == 2 * n - 1 {
                trim
            } else {
                shift(
                    tile,
                    if b.is_multiple_of(n / 4) {
                        -24
                    } else if (x + b / 3).is_multiple_of(n / 3) {
                        18
                    } else {
                        0
                    },
                )
            }
        } else if d < n / 6 || b == n - 1 {
            trim
        } else if y / n == floors + 1 && x / n == door && a >= n / 4 && a < 3 * n / 4 && b > n / 5 {
            if a == n / 2 + 1 && b == n * 2 / 3 {
                color(0xffdd75)
            } else {
                shift(trim, if a.is_multiple_of(3) { 25 } else { 10 })
            }
        } else if (x / n).is_multiple_of(gap)
            && a >= n / 4
            && a < 3 * n / 4
            && b >= n / 4
            && b < 3 * n / 4
        {
            if a == n / 4
                || a == n / 2
                || b == n / 4
                || b == n / 2
                || b == 3 * n / 4 - 1
                || a == 3 * n / 4 - 1
            {
                trim
            } else if h % 100 < w.num("lit", 65, 0, 100) as u32 {
                color(0xffdc81)
            } else {
                color(0x3f536a)
            }
        } else {
            let line = match w.v("facade", 0) {
                1 => b.is_multiple_of(n / 4),
                2 => a.is_multiple_of(n / 4),
                3 => a == b || a + b == n - 1,
                _ => b.is_multiple_of(n / 4) || (a + b / (n / 4) * (n / 4)).is_multiple_of(n / 2),
            };
            shift(wall, if line { -32 } else { (h % 23) as i32 - 11 })
        }
    }
    img
}
#[test]
fn world_consistency() {
    let mut p = Project::default();
    let a = region(&p);
    p.studio.work.values.insert("cx".into(), 1);
    let b = region(&p);
    for y in 0..256 {
        for x in 8..256 {
            assert_eq!(a.img.get_pixel(x, y), b.img.get_pixel(x - 8, y))
        }
    }
    p.studio.work.terrain.insert("1,0".into(), 9);
    assert_eq!(region(&p).data["cells"][528], 9);
    assert_eq!(building(&p).dimensions(), (112, 80))
}

// Keep the one-cell halo so edges agree with the adjacent region.
fn classify_grid(g: i32, workers: usize, cell: impl Fn(i32, i32) -> u8 + Sync) -> Vec<u8> {
    let side = (g + 2) as usize;
    let mut cells = vec![0; side * side];
    let fill = |start: usize, rows: &mut [u8]| {
        for (i, value) in rows.iter_mut().enumerate() {
            *value = cell((i % side) as i32 - 1, (start + i / side) as i32 - 1);
        }
    };
    if workers <= 1 {
        fill(0, &mut cells);
    } else {
        let height = side.div_ceil(workers);
        std::thread::scope(|scope| {
            for (stripe, rows) in cells.chunks_mut(height * side).enumerate() {
                let fill = &fill;
                scope.spawn(move || fill(stripe * height, rows));
            }
        });
    }
    cells
}
#[test]
fn terrain_stripes_match_serial() {
    for g in [8, 63, 64, 89, 96] {
        let f = |x, y| noise(x, y, 8, 42) as u8;
        assert_eq!(classify_grid(g, 1, f), classify_grid(g, 4, f));
    }
}
