use crate::{
    core::*,
    studio::{mix, rgb},
};
use image::{Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeMap;

#[derive(Default, Debug, Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Work {
    pub advanced: Value,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub stamp: Vec<i32>,
    pub values: BTreeMap<String, i32>,
    pub meta: BTreeMap<String, String>,
    pub keys: BTreeMap<u32, [i32; 4]>,
    pub mask: Vec<i32>,
    pub sequence: Vec<Vec<i32>>,
    pub links: Vec<Vec<i32>>,
    pub grades: Vec<Grade>,
    pub polygon: Vec<[f32; 2]>,
    pub terrain: BTreeMap<String, u8>,
    pub bookmarks: BTreeMap<String, [i32; 2]>,
}
#[derive(Default, Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Grade {
    pub visible: bool,
    pub hue: i32,
    pub light: i32,
    pub contrast: i32,
    pub saturation: i32,
    pub warmth: i32,
}
impl Work {
    pub fn v(&self, k: &str, d: i32) -> i32 {
        self.values.get(k).copied().unwrap_or(d)
    }
    pub fn num(&self, k: &str, d: i32, min: i32, max: i32) -> i32 {
        self.v(k, d).clamp(min, max)
    }
    pub fn flag(&self, k: &str) -> bool {
        self.v(k, 0) > 0
    }
    pub fn check(&self, n: u32) -> Res<()> {
        if !self.advanced.is_null() {
            let a = &self.advanced;
            let parts = a["parts"].as_array().ok_or("Missing Advanced layers")?;
            if !a["tools"].is_object()
                || !a["library"].is_array()
                || parts.is_empty()
                || parts.len() > 128
                || parts.iter().any(|p| {
                    !p.is_object()
                        || p["colors"].as_array().is_none_or(|c| c.len() != 6)
                        || p["type"].as_u64().is_none_or(|v| v > 11)
                        || p["colors"].as_array().is_some_and(|a| {
                            a.iter().any(|v| v.as_u64().is_none_or(|n| n > 0xffffff))
                        })
                        || ["art", "mask"]
                            .iter()
                            .any(|&k| p[k].is_object() && !p[k]["pixels"].is_array())
                })
                || a["library"].as_array().is_some_and(|x| x.len() > 1024)
            {
                return Err("Invalid Advanced layer stack or component library.".into());
            }
        }
        let invalid = |x: &Vec<i32>| {
            x.len() != n.pow(2) as usize || x.iter().any(|c| !(-1..=0xffffff).contains(c))
        };
        if self.values.len() > 192
            || self
                .values
                .iter()
                .any(|(k, v)| k.len() > 60 || v.unsigned_abs() > 0xffffff)
            || self.meta.len() > 24
            || self
                .meta
                .iter()
                .any(|(k, v)| k.len() > 64 || v.len() > 8192)
            || self
                .keys
                .iter()
                .any(|(k, v)| *k >= 16 || v.iter().any(|i| i.unsigned_abs() > 100))
            || self.grades.len() > 32
            || self.grades.iter().any(|g| {
                [g.hue, g.light, g.contrast, g.saturation, g.warmth]
                    .iter()
                    .any(|v| v.unsigned_abs() > 360)
            })
            || !self.stamp.is_empty() && invalid(&self.stamp)
            || !self.mask.is_empty() && invalid(&self.mask)
            || self.sequence.len() > 16
            || self.sequence.iter().any(invalid)
            || self.links.len() > 12
            || self.links.iter().any(invalid)
            || self.terrain.len() > 100000
            || self.terrain.iter().any(|(k, v)| {
                *v > 9
                    || k.len() > 32
                    || !k
                        .split_once(',')
                        .is_some_and(|(a, b)| a.parse::<i32>().is_ok() && b.parse::<i32>().is_ok())
            })
            || self.bookmarks.len() > 64
            || self.bookmarks.keys().any(|k| k.len() > 100)
        {
            return Err(
                "Invalid studio data. Check the frame sizes, settings and canvas limits.".into(),
            );
        }
        if !self.polygon.is_empty() {
            check_polygon(&self.polygon)?
        }
        Ok(())
    }
    fn key(&self, f: u32) -> [i32; 4] {
        let Some((a, l)) = self.keys.range(..=f).next_back() else {
            return self.keys.first_key_value().map_or([0; 4], |(_, x)| *x);
        };
        let Some((b, r)) = self.keys.range(f..).next() else {
            return *l;
        };
        if a == b || self.v("ease", 0) == 1 {
            return *l;
        }
        let mut t = (f - a) as f32 / (b - a) as f32;
        if self.v("ease", 0) == 2 {
            t = t * t * (3. - 2. * t)
        }
        std::array::from_fn(|i| (l[i] as f32 + (r[i] - l[i]) as f32 * t).round() as i32)
    }
    pub fn finish(&self, p: &Project, img: &mut RgbaImage) {
        if self.grades.is_empty()
            && self.keys.is_empty()
            && self.mask.is_empty()
            && self.links.is_empty()
        {
            return;
        }
        let n = p.size;
        let ms = masks();
        let grades: Vec<_> = self
            .grades
            .iter()
            .filter(|g| g.visible)
            .map(|g| {
                (
                    Project {
                        hue: g.hue,
                        brightness: g.light,
                        contrast: g.contrast,
                        saturation: g.saturation,
                        ..Project::default()
                    },
                    g.warmth,
                )
            })
            .collect();
        for f in 0..p.frames {
            let [dx, dy, light, alpha] = self.key(f);
            for k in 0..64 {
                if p.studio.edits.contains_key(&((f * 64 + k) as usize)) {
                    continue;
                }
                let x0 = k % 8 * n;
                let y0 = (k / 8 + f * 8) * n;
                let prior = image::imageops::crop_imm(img, x0, y0, n, n).to_image();
                let m = *ms.get(k as usize).unwrap_or(&255) as u32;
                let links: Vec<_> = self
                    .links
                    .iter()
                    .enumerate()
                    .filter(|(slot, _)| {
                        let i = slot % 4 * 2;
                        let sides = (1 << i) | (1 << ((i + 2) % 8));
                        k < 56
                            && if *slot < 4 {
                                m & (1 << i) == 0
                            } else if *slot < 8 {
                                m & sides == 0
                            } else {
                                m & sides == sides && m & (2 << i) == 0
                            }
                    })
                    .collect();
                for y in 0..n {
                    for x in 0..n {
                        let i = (y * n + x) as usize;
                        let u = (x as i32 - dx).rem_euclid(n as i32) as u32;
                        let v = (y as i32 - dy).rem_euclid(n as i32) as u32;
                        let mut c = *prior.get_pixel(u, v);
                        for (_, link) in &links {
                            if link[i] >= 0 {
                                c = color(link[i])
                            }
                        }
                        if c[3] > 0 {
                            for (g, w) in &grades {
                                c = grade(c, g);
                                c[0] = (c[0] as i32 + w).clamp(0, 255) as u8;
                                c[2] = (c[2] as i32 - w).clamp(0, 255) as u8
                            }
                            c = shift(c, light);
                            c[3] = (255 * (100 - alpha.clamp(0, 100)) / 100) as u8;
                        }
                        if f > 0 && self.mask.get(i).is_some_and(|c| *c < 0) {
                            c = *img.get_pixel(x0 + x, k / 8 * n + y)
                        }
                        img.put_pixel(x0 + x, y0 + y, c)
                    }
                }
            }
        }
    }
}
fn check_polygon(a: &[[f32; 2]]) -> Res<()> {
    if !(3..=32).contains(&a.len()) || a.iter().flatten().any(|x| !(0.0..=1.0).contains(x)) {
        return Err("Choose 3–32 collider points inside the tile.".into());
    }
    let cross = |p: [f32; 2], q: [f32; 2], r: [f32; 2]| {
        (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    };
    let mut area = 0.;
    for (i, p) in a.iter().copied().enumerate() {
        let q = a[(i + 1) % a.len()];
        area += cross([0., 0.], p, q);
        if a[i + 1..].contains(&p) {
            return Err("A collider point repeats.".into());
        }
        for j in i + 2..a.len() {
            if i == 0 && j + 1 == a.len() {
                continue;
            }
            let (r, s) = (a[j], a[(j + 1) % a.len()]);
            if cross(p, q, r) * cross(p, q, s) <= 0.
                && cross(r, s, p) * cross(r, s, q) <= 0.
                && (0..2)
                    .all(|d| p[d].min(q[d]) <= r[d].max(s[d]) && p[d].max(q[d]) >= r[d].min(s[d]))
            {
                return Err("Collider edges cross. Place the vertices in order.".into());
            }
        }
    }
    if area.abs() < 0.001 {
        return Err("Collider is too small.".into());
    }
    Ok(())
}
pub struct Recipe {
    mode: i32,
    scale: u32,
    detail: u32,
    rough: i32,
    seed: u32,
    n: u32,
    ink: Rgba<u8>,
    accent: Rgba<u8>,
    speed: i32,
}
impl Recipe {
    pub fn new(p: &Project) -> Self {
        let w = &p.studio.work;
        Self {
            mode: w.v("recipe", 0),
            scale: w.num("scale", 4, 1, 32) as u32,
            detail: w.num("detail", 30, 0, 100) as u32,
            rough: w.num("rough", 28, 0, 100),
            seed: p.seed,
            n: p.size,
            ink: color(p.ink),
            accent: color(w.v("accent", 0xffd279)),
            speed: w.num("drift", 1, -8, 8),
        }
    }
    pub fn paint(&self, x: u32, y: u32, k: u32, f: u32) -> Rgba<u8> {
        let n = self.n;
        let a = self.scale;
        let seed = self.seed;
        let x = (x as i32 + self.speed * f as i32).rem_euclid(n as i32) as u32;
        let h = hash(x, y, seed);
        let cell = hash(x / a, y / a, seed);
        let shade = |v: i32| shift(self.ink, self.rough * v / 100);
        let m = (cell % 101) as i32 - 50;
        let noise = (h % 61) as i32 - 30;
        let wave = ((x as f32 / n as f32 * std::f32::consts::TAU).sin() * a as f32).round() as i32;
        let motif = match self.mode {
            1 => {
                if h % 100 < self.detail {
                    if hash(x, y.saturating_sub(1), seed).is_multiple_of(2) {
                        84
                    } else {
                        -85
                    }
                } else {
                    noise
                }
            }
            2 => {
                if y.is_multiple_of(a) || (x + y / a % 2 * a).is_multiple_of(a * 2) {
                    -110
                } else {
                    m + noise / 3
                }
            }
            3 => {
                if (y as i32 + wave).rem_euclid(a as i32) == 0 {
                    96
                } else {
                    noise / 2 - 20
                }
            }
            4 => {
                if (x + y).is_multiple_of(a) || (x + n - y).is_multiple_of(a) {
                    80
                } else {
                    m
                }
            }
            5 => {
                if x.is_multiple_of(a) || y.is_multiple_of(a) {
                    -80
                } else if (x / a + y / a).is_multiple_of(2) {
                    65
                } else {
                    -16
                }
            }
            6 => {
                if (x as i32 + wave / 2 + (hash(0, y / a, seed) % 3) as i32)
                    .rem_euclid((a * 2) as i32)
                    == 0
                {
                    -98
                } else {
                    (hash(0, y, seed) % 70) as i32 - 35
                }
            }
            7 => {
                if (x + y / 2 + cell % 2).is_multiple_of(a) {
                    106
                } else {
                    -45 + noise
                }
            }
            8 => {
                if ((x % a) as i32 - a as i32 / 2).pow(2) + ((y % a) as i32 - a as i32 / 2).pow(2)
                    < (a * a / 5) as i32
                {
                    m + 56
                } else {
                    -60
                }
            }
            9 => {
                if (x + y * 2).is_multiple_of(a) {
                    90
                } else {
                    if x.is_multiple_of(a) {
                        -80
                    } else {
                        -10
                    }
                }
            }
            10 => {
                if x.is_multiple_of(a) || y.is_multiple_of(a) {
                    if x.is_multiple_of(a) && y.is_multiple_of(a) {
                        100
                    } else {
                        -70
                    }
                } else {
                    m / 2
                }
            }
            11 => {
                if (x + y / a % 2 * a / 2) % a < 2 && y % a < 2 {
                    112
                } else {
                    noise / 3
                }
            }
            _ => m + noise / 2,
        };
        let b = if (46..56).contains(&k) {
            (hash(k, 0, seed) % 17) as i32 - 8
        } else {
            0
        };
        let c = shade(motif + b);
        if self.mode != 1 && h % 300 < self.detail {
            mix(c, self.accent, 55, 0)
        } else {
            c
        }
    }
}
pub fn clean(p: &Project) -> Project {
    let mut q = p.clone();
    q.legacy = None;
    q.studio.notes.clear();
    q.studio.work.bookmarks.clear();
    q.studio.work.meta.retain(|k, _| {
        matches!(
            k.as_str(),
            "pack" | "author" | "license" | "tags" | "version"
        )
    });
    q
}
pub fn blueprint(p: &Project) -> Value {
    let mut v = p
        .legacy
        .clone()
        .filter(|v| v["blueprint"].is_object())
        .unwrap_or_else(|| json!({"blueprint":{},"map":{}}));
    let b = &mut v["blueprint"];
    let s = &p.studio;
    let w = &s.work;
    let bitmap = |a: &Vec<i32>| json!({"size":p.size,"cell":-1,"frame":-1,"pixels":a});
    let mut parts = crate::forge::unity_parts(p);
    if !parts.is_empty() {
        b["seamless"] = json!(false);
        b["originalMotion"] = json!(true);
    }
    if !p.source.is_empty() || w.flag("recipe") {
        let art = if !p.source.is_empty() {
            p.source.clone()
        } else {
            let r = Recipe::new(p);
            (0..p.size.pow(2))
                .map(|i| rgb(r.paint(i % p.size, i / p.size, 46, 0)))
                .collect()
        };
        parts.push(json!({"type":1,"visible":true,"art":bitmap(&art),"opacity":100,"colors":[p.ground,p.ink,p.ink,p.ink,p.ink,p.ink]}));
    }
    for l in &s.layers {
        let mut part = json!({"type":l.kind,"visible":!l.hidden,"locked":l.locked,"opacity":l.opacity,"density":l.density,"width":l.width,"seed":l.seed as i32,"travelX":l.travel,"travelY":l.rise,"flip":l.flip,"rotation":u16::from(l.turn)*90,"placement":l.zone,"blend":l.blend});
        part["colors"] = json!(vec![l.color; 6]);
        if !l.art.is_empty() {
            part["art"] = bitmap(&l.art)
        }
        if !l.mask.is_empty() {
            part["mask"] = bitmap(&l.mask)
        }
        parts.push(part)
    }
    if w.advanced.is_null()
        && parts.is_empty()
        && b["parts"].as_array().is_none_or(|a| a.is_empty())
    {
        let a = p.atlas();
        let n = p.size;
        let art = image::imageops::crop_imm(&a, n * 6, n * 5, n, n)
            .to_image()
            .pixels()
            .map(|c| rgb(*c))
            .collect::<Vec<_>>();
        parts.push(json!({"type":1,"visible":true,"art":bitmap(&art),"opacity":100,"colors":vec![p.ink;6]}))
    }
    for part in &mut parts {
        for (k, v) in [
            ("noise", 4),
            ("cluster", 2),
            ("stone", 7),
            ("brickW", 8),
            ("brickH", 5),
            ("grass", 3),
            ("scale", 52),
            ("width", 2),
            ("count", 1),
            ("cycles", 1),
        ] {
            if part[k].as_i64().unwrap_or(0) < 1 {
                part[k] = json!(v)
            }
        }
        if !part["art"].is_object() {
            part["art"] = json!({"size":16,"pixels":[]})
        }
    }
    if !parts.is_empty() || !b["parts"].is_array() {
        b["parts"] = json!(parts)
    }
    b["library"] = json!([]);
    let order: Vec<_> = (0..p.frames as usize)
        .map(|i| s.order.get(i).copied().unwrap_or(i as i32).max(0))
        .collect();
    b["sourceFrames"] = json!(order.iter().max().unwrap_or(&0) + 1);
    b["order"] = json!(order);
    b["road"] = json!(s.on("road"));
    b["roadWidth"] = json!(s.effects.get("roadWidth").copied().unwrap_or(55));
    let get = |k: &str, d: i32| s.effects.get(k).copied().unwrap_or(d);
    b["single"] = json!({"enabled":!p.source.is_empty()||w.flag("recipe"),"exactColors":s.on("exactColors"),"customColors":true,"style":get("edgeStyle",0).clamp(0,5),"outer":get("outer",4).clamp(0,32),"inner":get("inner",2).clamp(0,32),"inset":get("inset",1).clamp(0,32),"thickness":get("edgeWidth",2).clamp(0,32),"angle":get("angle",225),"relief":get("relief",70).clamp(0,100),"fringe":get("fringe",22).clamp(0,100),"dark":get("dark",0x172333),"bright":get("bright",0xffefbc)});
    b["frozen"] = json!(s
        .edits
        .iter()
        .filter(|(i, _)| s.locked.contains(&(*i % 64)))
        .map(|(i, art)| json!({"size":p.size,"cell":i%64,"frame":i/64,"pixels":art}))
        .collect::<Vec<_>>());
    if !b["polygon"].is_array() {
        b["polygon"] = json!([0, 0, 1, 0, 1, 1, 0, 1])
    }
    let mut holds = vec![1; 16];
    for (i, h) in s.holds.iter().enumerate() {
        holds[i] = *h
    }
    let edits: Vec<_> = s
        .edits
        .iter()
        .map(|(i, art)| json!({"size":p.size,"cell":i%64,"frame":i/64,"pixels":art}))
        .collect();
    let patch = json!({"size":p.size,"title":p.name,"seed":p.seed as i32,"hue":p.hue,"brightness":p.brightness,"darkness":0,"contrast":p.contrast,"saturation":p.saturation,"view":match p.view.as_str(){"platform"=>1,"iso"=>2,_=>0},"animate":p.frames>1,"frames":p.frames,"holds":holds,"fps":p.fps,"pingPong":p.ping,"syncStart":!p.random,"speedVariation":p.spread,"footstep":s.footstep,"movement":s.effects.get("movement").unwrap_or(&100).to_owned() as f32/100.,"customPalette":s.palette,"edits":edits});
    b.as_object_mut()
        .unwrap()
        .extend(patch.as_object().unwrap().clone());
    if !w.polygon.is_empty() {
        b["collision"] = json!(2);
        b["polygon"] = json!(w.polygon.iter().flatten().copied().collect::<Vec<_>>())
    } else {
        b["collision"] = json!(s.effects.get("collision").unwrap_or(&1))
    }
    if let Some(a) = &s.look {
        b["look"] = json!(a)
    }
    b["rules"] = json!({"custom":s.custom,"omit":p.rules==0,"layout":if s.on("only"){2}else if p.rules==4{1}else{0},"freeze":s.on("freeze"),"fallback":s.get("fallback"),"fill":s.get("fill"),"interior":i32::from(s.on("fixed"))});
    let t = &mut b["tools"];
    if !t.is_object() {
        *t = json!({})
    }
    t["adjustments"] = json!(w.grades);
    t["sequence"] = json!(w.sequence.iter().map(bitmap).collect::<Vec<_>>());
    t["links"] = json!(w.links.iter().map(bitmap).collect::<Vec<_>>());
    t["motionMask"] = bitmap(&w.mask);
    t["trigger"] = json!(w.v("contact", 0));
    t["surfaces"] = json!(s.junction.surfaces.iter().map(bitmap).collect::<Vec<_>>());
    t["joins"] = json!(s.junction.pairs);
    t["diagonals"] = json!(!s.junction.sides);
    for (group,keys,flags) in [
        ("platform","overhang vines underside left right wallWidth ends cracks slope rungGap rail roots thickness","floating oneWay ladder destructible"),
        ("weather","rain wet snow growth moss corruption wind glow glowInk damageStages density ambientColor ambient","footprints ripples bend"),
        ("variants","patch offset","diagonal separate")]{
        if !t[group].is_object(){t[group]=json!({})}
        for k in keys.split_whitespace(){if let Some(val)=s.effects.get(k){t[group][k]=json!(val)}}
        for k in flags.split_whitespace(){t[group][k]=json!(s.on(k))}
    }
    t["platform"]["enabled"] = json!(p.view == "platform");
    t["platform"]["shapes"] = json!((0..64)
        .map(|i| s.shapes.get(i).copied().unwrap_or(0))
        .collect::<Vec<_>>());
    t["variants"]["weights"] = json!((0..10)
        .map(|i| s.weights.get(i).copied().unwrap_or(10))
        .collect::<Vec<_>>());
    t["variants"]["weighted"] = json!(!s.weights.is_empty());
    t["weather"]["enabled"] = json!(true);
    t["locks"] = json!([]);
    t["damage"] = json!(s.get("damage"));
    t["friction"] = json!(get("friction", 40) as f32 / 100.);
    t["customFriction"] = json!(s.effects.contains_key("friction"));
    t["weather"]["freeze"] = json!(w.flag("frozen"));
    t["weather"]["seasonSeconds"] = json!(if w.flag("seasons") {
        w.num("dayLength", 60, 4, 300)
    } else {
        0
    });
    t["block"] = json!(s.get("block").clamp(1, 16));
    t["foamSpeed"] = json!(s.junction.fps.max(1));
    for k in [
        "rest",
        "delay",
        "playChance",
        "phase",
        "flowX",
        "flowY",
        "levels",
        "tolerance",
        "from",
        "to",
    ] {
        if let Some(v) = s.effects.get(k) {
            t[k] = json!(v)
        }
    }
    for k in ["reverse", "continuous", "replace", "repair"] {
        t[k] = json!(s.on(k))
    }
    t["weather"]["spread"] = json!(w.flag("spreadGrowth"));
    t["weather"]["buildup"] = json!(w.num("buildup", 0, 0, 100));
    t["weather"]["windSpeed"] = json!(w.num("windSpeed", 100, 0, 500) as f32 / 100.);
    for k in ["propTop", "propFlip", "split", "lighting", "manifest"] {
        t[k] = json!(w.flag(k));
    }
    t["threshold"] = json!(w.num("cutoff", 180, 0, 255));
    t["chance"] = json!(get("active", 100).clamp(0, 100));
    t["platform"]["autoCollider"] = json!(w.flag("trace"));
    for (name, key, default) in [
        ("hue", "patchHue", 0),
        ("saturation", "patchSat", 0),
        ("brightness", "patchLight", 0),
        ("spacing", "spacing", 2),
        ("chance", "chance", 20),
        ("span", "propSize", 2),
    ] {
        t["variants"][name] = json!(w.v(key, default))
    }
    t["variants"]["stamp"] = bitmap(&w.stamp);
    crate::advanced::overlay(p, b);
    if s.on("disableShape") {
        b["tools"]["platform"]["enabled"] = json!(false)
    }
    // A sibling extension keeps Desktop-only tracks and composited layers through
    // JSON round trips without mixing them into the Unity drawing instructions.
    if !w.advanced.is_null() {
        v["desktop"] = json!({"version":1,"layers":s.layers,"keys":w.keys,"values":w.values,"effects":s.effects,
        "grain":p.grain,"rim":p.rim,"outline":p.outline,"shadow":p.shadow,
        "order":s.order,"weights":s.weights,"origin":w.advanced["origin"],
        "canvas":{"w":p.w,"h":p.h,"cells":p.cells,"terrain":w.terrain},
        "locks":s.locked,"shapes":s.shapes,"holds":s.holds});
    }
    if !v["map"].is_object() {
        v["map"] = json!({})
    }
    v["map"]["paint"] = json!((0..108)
        .map(|i| p.cells[(i % 12 * p.w / 12) + (i / 12 * p.h / 9) * p.w])
        .collect::<Vec<_>>());
    v["map"]["width"] = json!(12);
    v["map"]["height"] = json!(9);
    v
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn transfer_layer_rotation_and_locks() {
        let mut p = Project::default();
        p.studio.layers.push(crate::studio::Layer {
            turn: 3,
            kind: 2,
            opacity: 100,
            ..Default::default()
        });
        p.studio.order = vec![3, 2, 0, 1];
        p.studio.edits.insert(1, vec![0x001122; 256]);
        p.studio.locked.push(1);
        p.studio.effects.insert("friction".into(), 67);
        let q = Project::read(blueprint(&p)).unwrap();
        assert_eq!(q.studio.layers[0].turn, 3);
        assert_eq!(q.studio.order, p.studio.order);
        assert_eq!(q.studio.locked, p.studio.locked);
        assert_eq!(q.studio.get("friction"), 67);
    }
    #[test]
    fn motion_tracks_and_freeze() {
        let mut p = Project {
            frames: 5,
            ..Project::default()
        };
        let n = p.size;
        let w = &mut p.studio.work;
        w.keys.insert(0, [0; 4]);
        w.keys.insert(4, [8, 4, 0, 0]);
        assert_eq!(w.key(1), [2, 1, 0, 0]);
        w.values.insert("ease".into(), 1);
        assert_eq!(w.key(3), [0; 4]);
        w.values.insert("ease".into(), 2);
        assert_eq!(w.key(1), [1, 1, 0, 0]);
        assert_eq!(w.key(8), [8, 4, 0, 0]);
        w.mask = vec![0; (n * n) as usize];
        w.mask[0] = -1;
        let mut atlas = RgbaImage::from_fn(8 * n, 40 * n, |_, y| {
            color(if y < 8 * n { 0x515151 } else { 0xaabbcc })
        });
        p.studio.work.finish(&p, &mut atlas);
        assert_eq!(atlas[(0, 8 * n)], atlas[(0, 0)]);
        assert_ne!(atlas[(1, 8 * n)], atlas[(1, 0)]);
        let saved = serde_json::to_string(&p).unwrap();
        assert_eq!(
            serde_json::from_str::<Project>(&saved)
                .unwrap()
                .studio
                .work
                .keys,
            p.studio.work.keys
        );
    }
    #[test]
    fn procedural_surfaces_and_strips() {
        let mut p = Project {
            preset: 12,
            frames: 2,
            ..Project::default()
        };
        let mut unique = std::collections::HashSet::new();
        for mode in 1..=12 {
            p.studio.work.values.insert("recipe".into(), mode);
            p.validate().unwrap();
            let img = p.atlas();
            assert_eq!(img, p.atlas());
            unique.insert(img.into_raw());
        }
        assert_eq!(unique.len(), 12);
        let len = (p.size * p.size) as usize;
        p.studio.work.sequence = vec![vec![0xff0000; len], vec![0x0000ff; len]];
        p.validate().unwrap();
        let atlas = p.atlas();
        let (x, y) = (p.size * 6 + 4, p.size * 5 + 4);
        assert_ne!(atlas[(x, y)], atlas[(x, y + p.size * 8)]);
        p.studio.work.sequence[1].pop();
        assert!(p.validate().is_err());
    }
    #[test]
    fn links_grades_and_polygon_validation() {
        let mut p = Project::default();
        let n = p.size;
        p.studio.work.links = vec![vec![0x123456; (n * n) as usize]; 8];
        p.studio.work.grades = vec![
            Grade {
                visible: true,
                warmth: 5,
                ..Grade::default()
            },
            Grade {
                visible: true,
                warmth: 3,
                ..Grade::default()
            },
        ];
        p.studio.work.polygon = vec![[0., 0.], [1., 0.], [1., 1.]];
        p.validate().unwrap();
        let mut a = RgbaImage::new(8 * n, 8 * n * p.frames);
        p.studio.work.finish(&p, &mut a);
        assert_eq!(a[(0, 0)], color(0x1a344e));
        assert_eq!(a[(n * 6, n * 5)][3], 0);
        p.studio.work.polygon = vec![[0., 0.], [1., 1.], [1., 0.], [0., 1.]];
        assert!(p.validate().is_err());
    }
}
