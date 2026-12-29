// The archive is built by scripts/pack_catalog.py. IDs 1..104 are Studio
// starting sets. The remaining groups are 37 coordinated sets per biome.
use crate::core::*;
use image::RgbaImage;
use serde_json::Value;
use std::path::Path;
const DATA: &[u8] = include_bytes!("../art/catalog.bin");
pub const COUNT: usize = 104 + 37 * 26;
pub fn atlas(id: usize) -> RgbaImage {
    let at = |j: usize| {
        (COUNT + 1) * 4 + u32::from_be_bytes(DATA[j * 4..j * 4 + 4].try_into().unwrap()) as usize
    };
    image::load_from_memory(&DATA[at(id - 1)..at(id)])
        .expect("bundled reference")
        .into_rgba8()
}
pub fn catalog() -> Value {
    serde_json::from_str(include_str!("../ui/catalog.json")).unwrap()
}
pub fn kit(p: &Project, biome: usize, folder: &Path) -> Res<()> {
    if biome >= 26 {
        return Err("Select a biome".into());
    }
    let list = catalog();
    let base = 104 + biome * 37;
    std::fs::create_dir(folder).map_err(|e| format!("Choose a fresh location. {e}"))?;
    for i in base..base + 37 {
        let mut q = p.clone();
        q.name = list["entries"][i][0].as_str().unwrap().into();
        q.frames = list["entries"][i][1].as_u64().unwrap() as u32;
        q.view = "terrain".into();
        q.preset = 0;
        q.source.clear();
        q.studio.work.sequence.clear();
        q.studio.work.advanced = Value::Null;
        q.studio.work.values.remove("recipe");
        q.legacy = None;
        q.studio.order.clear();
        q.studio.holds.clear();
        q.studio.edits.clear();
        q.studio.locked.clear();
        q.studio.notes.clear();
        q.studio.effects.insert("catalog".into(), (i + 1) as i32);
        let name = crate::safe(&q.name);
        crate::export::atomic(&folder.join(format!("{name}.png")), &png(&q.atlas()))?;
        crate::export::atomic(
            &folder.join(format!("{name}.tilekin")),
            &serde_json::to_vec(&q).map_err(err)?,
        )?;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_entries_render() {
        let list = catalog();
        assert_eq!(list["entries"].as_array().unwrap().len(), COUNT);
        for i in 1..=COUNT {
            let a = atlas(i);
            assert_eq!(a.width(), 128);
            assert_eq!(list["entries"][i - 1][1], a.height() / 128);
            if i <= 104 {
                let mut p = Project {
                    frames: a.height() / 128,
                    view: ["terrain", "terrain", "platform", "iso"][(i - 1) % 4].into(),
                    ..Default::default()
                };
                p.studio.effects.insert("catalog".into(), i as i32);
                assert!(p.atlas() == a, "preset {i}")
            }
        }
        let folder = tempfile::tempdir().unwrap();
        let dest = folder.path().join("kit");
        kit(&Project::default(), 0, &dest).unwrap();
        assert_eq!(std::fs::read_dir(dest).unwrap().count(), 74)
    }
}
