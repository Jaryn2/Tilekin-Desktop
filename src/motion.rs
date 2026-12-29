use crate::core::*;
use serde_json::{json, Value};
impl Project {
    pub fn timing(&self) -> Value {
        let s = &self.studio;
        let n = self.timeline().len() as u32;
        let val =
            |name: &str, def: i32| s.effects.get(name).copied().unwrap_or(def).clamp(-64, 100);
        let flow = s.on("continuous") || s.on("gust");
        let (fx, fy, phase) = (val("flowX", 1), val("flowY", 0), val("phase", 0));
        let chance = val("playChance", 100).max(0) as u32;
        let active = val("active", 100).max(0) as u32;
        let delay = val("delay", 0).clamp(0, 32) as u32;
        let mut starts = vec![];
        let mut waits = vec![];
        let mut rates = vec![];
        for i in 0..self.cells.len() {
            let (x, y) = ((i % self.w) as u32, (self.h - 1 - i / self.w) as u32);
            let h = hash(x, y, self.seed);
            if hash(x, y, self.seed ^ 411) % 100 >= active {
                starts.push(0);
                waits.push(0);
                rates.push(0.);
                continue;
            }
            let first = if flow {
                x as i32 * fx + y as i32 * fy
            } else if self.random {
                (h % n) as i32
            } else {
                0
            };
            starts.push((first + phase).rem_euclid(n as i32));
            let mut pause = hash(x, y, self.seed ^ 745) % (delay + 1);
            for j in 0..4 {
                if hash(x, y, self.seed.wrapping_add(j * 239 + 907)) % 100 < chance {
                    break;
                }
                pause += n
            }
            waits.push(pause.min(512 - n));
            rates.push(
                self.fps as f32
                    * (1. + (((h >> 8) % 201) as i32 - 100) as f32 * self.spread as f32 / 10000.),
            )
        }
        json!({"active":active,"offsets":starts,"pauses":waits,"speeds":rates,"flow":flow,"flowX":fx,"flowY":fy,"phase":phase,"playChance":chance,"delay":delay})
    }
}
#[test]
fn map_timing() {
    let mut p = Project::default();
    for (k, v) in [
        ("continuous", 1),
        ("flowX", -1),
        ("phase", 1),
        ("playChance", 0),
    ] {
        p.studio.effects.insert(k.into(), v);
    }
    let r = p.timing();
    assert_eq!(r["offsets"][0], 1);
    assert_eq!(r["offsets"][1], 0);
    assert_eq!(r["pauses"][0], p.timeline().len() * 4);
}
