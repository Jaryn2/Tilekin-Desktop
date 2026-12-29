use crate::{core::*, export::atomic, maps, work, world};
use image::{
    imageops::{crop_imm, replace},
    RgbaImage,
};
use serde_json::{json, Value};
use std::{fs, path::Path};
pub fn preview(p: &Project, op: &str, a: &Value) -> Res<Value> {
    match op {
        "region" => {
            let r = world::region(p);
            Ok(json!({"image":enc(&r.img),"map":r.data}))
        }
        "building" => Ok(json!(enc(&world::building(p)))),
        "lights" => {
            let n = p.size;
            let mut q = p.clone();
            q.frames = 1;
            let src = q.render()?;
            let tile = crop_imm(&src, 6 * n, 5 * n, n, n).to_image();
            Ok(
                json!({"images":(0..4).map(|k|enc(&maps::light(&q,&tile,k))).collect::<Vec<_>>(),"base":enc(&tile)}),
            )
        }
        "batch" => maps::batch(p),
        "reference" => maps::reference(a),
        _ => Err("Unknown tool".into()),
    }
}
pub fn sheet(p: &Project, atlas: &RgbaImage) -> RgbaImage {
    let n = p.size;
    let mut out = RgbaImage::new(n * 12, n * 9);
    for (i, k) in p.indices().iter().take(108).enumerate() {
        let k = *k as u32;
        let tile = crop_imm(atlas, k % 8 * n, k / 8 * n, n, n).to_image();
        replace(
            &mut out,
            &tile,
            (i % 12) as i64 * n as i64,
            (i / 12) as i64 * n as i64,
        );
    }
    out
}
pub fn write(p: &Project, kind: &str, folder: &Path) -> Res<()> {
    p.validate()?;
    if !matches!(
        kind,
        "pack"
            | "world"
            | "lights"
            | "building"
            | "variants"
            | "unity"
            | "share"
            | "starters"
            | "selection"
    ) {
        return Err("Unknown delivery format".into());
    }
    if folder.exists() {
        return Err("Choose a new folder for this delivery.".into());
    }
    let dir = tempfile::Builder::new()
        .prefix(".tilekin-")
        .tempdir_in(folder.parent().ok_or("Choose a parent directory")?)
        .map_err(err)?;
    let root = dir.path();
    let mut files = vec![];
    let mut save = |name: &str, b: &[u8]| -> Res<()> {
        files.push(json!({"file":name,"bytes":b.len()}));
        atomic(&root.join(name), b)
    };
    let w = &p.studio.work;
    match kind {
        "world" => {
            let r = world::region(p);
            save("Region.png", &png(&r.img))?;
            save("Region.json", &serde_json::to_vec(&r.data).map_err(err)?)?;
        }
        "building" => save("Building.png", &png(&world::building(p)))?,
        "unity" => {
            let mut bundle = work::blueprint(p);
            save("Editable.json", &serde_json::to_vec(&bundle).map_err(err)?)?;
            let n = p.size;
            let atlas = p.render()?;
            let mut cells = vec![];
            for f in 0..p.frames {
                for k in 0..64 {
                    let a = crop_imm(&atlas, k % 8 * n, (f * 8 + k / 8) * n, n, n).to_image();
                    let pixels = a
                        .pixels()
                        .map(|c| crate::studio::rgb(*c))
                        .collect::<Vec<_>>();
                    cells.push(json!({"size":n,"cell":k,"frame":f,"pixels":pixels}))
                }
            }
            bundle["blueprint"]["frozen"] = json!(cells);
            save(
                "Pixel copy.json",
                &serde_json::to_vec(&bundle).map_err(err)?,
            )?;
            save("Source.tilekin", &serde_json::to_vec(p).map_err(err)?)?;
        }
        "starters" | "selection" => {
            let names = crate::catalog::catalog();
            let ids = if kind == "starters" {
                (0..104).collect::<Vec<_>>()
            } else {
                let selected = w.meta.get("selection").ok_or("Choose at least one set.")?;
                let mut ids = selected
                    .split(',')
                    .map(|k| {
                        k.parse::<usize>()
                            .ok()
                            .filter(|i| *i < crate::catalog::COUNT)
                            .ok_or("Invalid batch selection.")
                    })
                    .collect::<Result<Vec<_>, _>>()?;
                ids.sort_unstable();
                ids.dedup();
                ids
            };
            for i in ids {
                let q = crate::advanced::select(
                    p,
                    if i < 104 { "preset" } else { "kit" },
                    if i < 104 { i } else { i - 104 },
                )?;
                let title = crate::safe(names["entries"][i][0].as_str().unwrap_or("Terrain"));
                save(&format!("{i:04}-{title}.png"), &png(&q.render()?))?;
                save(
                    &format!("{i:04}-{title}.tilekin"),
                    &serde_json::to_vec(&work::clean(&q)).map_err(err)?,
                )?;
            }
        }
        "variants" => {
            for i in 0..w.num("count", 12, 2, 36) as u32 {
                let mut q = maps::variant(p, i);
                q.name = format!(
                    "{} {:02}",
                    p.name.chars().take(40).collect::<String>(),
                    i + 1
                );
                save(&format!("Look-{:02}.png", i + 1), &png(&q.render()?))?;
                save(
                    &format!("Look-{:02}.tilekin", i + 1),
                    &serde_json::to_vec(&work::clean(&q)).map_err(err)?,
                )?;
            }
        }
        "share" => save(
            "Tilekin.tilepack",
            &serde_json::to_vec(&work::clean(p)).map_err(err)?,
        )?,
        _ => {
            let atlas = p.render()?;
            if kind == "pack" {
                save("Atlas.png", &png(&atlas))?;
                save("Preview.png", &png(&sheet(p, &atlas)))?;
                save(
                    "License.txt",
                    w.meta
                        .get("license")
                        .map_or(
                            "No permission specified. Contact the author.",
                            String::as_str,
                        )
                        .as_bytes(),
                )?;
                save("Terrain.json",&serde_json::to_vec(&json!({"cells":p.indices(),"size":p.size,"frames":p.frames,"width":p.w,"height":p.h,"timeline":p.timeline(),"masks":p.lookup(),"timing":p.timing()})).map_err(err)?)?;
                if w.flag("editable") {
                    save(
                        "Tilekin.tilepack",
                        &serde_json::to_vec(&work::clean(p)).map_err(err)?,
                    )?
                }
            }
            if kind == "lights" || w.flag("includeMaps") {
                for (k, name) in maps::NAMES.iter().enumerate() {
                    save(&format!("{name}.png"), &png(&maps::light(p, &atlas, k)))?;
                }
            }
        }
    }
    let manifest = json!({"format":1,"type":kind,"project":p.name,"tileSize":p.size,"settings":work::clean(p).studio.work.meta,"files":files});
    atomic(
        &root.join("Manifest.json"),
        &serde_json::to_vec_pretty(&manifest).map_err(err)?,
    )?;
    if folder.exists() {
        return Err("Delivery folder appeared. Choose a fresh path.".into());
    }
    fs::rename(dir.path(), folder).map_err(err)
}
pub fn library(path: &Path, op: &str, a: &Value) -> Res<Value> {
    fs::create_dir_all(path).map_err(err)?;
    let db = rusqlite::Connection::open(path.join("Exchange.sqlite3")).map_err(err)?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS packs(id INTEGER PRIMARY KEY,name TEXT, author TEXT,tags TEXT,thumb TEXT,star INTEGER DEFAULT 0,project TEXT);").map_err(err)?;
    let id = a["id"].as_i64().unwrap_or(-1);
    match op {
        "install" => {
            let p = work::clean(&Project::read(a["project"].clone())?);
            let thumb = enc(&image::imageops::thumbnail(
                &sheet(&p, &p.render()?),
                144,
                108,
            ));
            let m = &p.studio.work.meta;
            let bytes = serde_json::to_string(&p).map_err(err)?;
            db.execute(
                "INSERT INTO packs(name,author,tags,thumb,project) VALUES(?1,?2,?3,?4,?5)",
                rusqlite::params![
                    m.get("pack")
                        .filter(|x| !x.trim().is_empty())
                        .unwrap_or(&p.name),
                    m.get("author"),
                    m.get("tags"),
                    thumb,
                    bytes
                ],
            )
            .map_err(err)?;
        }
        "star" => {
            db.execute("UPDATE packs SET star=1-star WHERE id=?1", [id])
                .map_err(err)?;
        }
        "remove" => {
            db.execute("DELETE FROM packs WHERE id=?1", [id])
                .map_err(err)?;
        }
        "get" => {
            let text: String = db
                .query_row("SELECT project FROM packs WHERE id=?1", [id], |r| r.get(0))
                .map_err(err)?;
            return Ok(json!(Project::read(
                serde_json::from_str(&text).map_err(err)?
            )?));
        }
        "list" => {}
        _ => return Err("Unknown library action.".into()),
    }
    let mut stmt=db.prepare("SELECT id,name,ifnull(author,''),ifnull(tags,''),thumb,star FROM packs ORDER BY id DESC").map_err(err)?;
    let rows=stmt.query_map([],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"name":r.get::<_,String>(1)?,"author":r.get::<_,String>(2)?,"tags":r.get::<_,String>(3)?,"image":r.get::<_,String>(4)?,"star":r.get::<_,bool>(5)?}))).map_err(err)?.collect::<Result<Vec<_>,_>>().map_err(err)?;
    Ok(json!(rows))
}
#[test]
fn deliveries_and_packs() {
    let root = tempfile::tempdir().unwrap();
    let d = root.path();
    let mut p = Project::default();
    p.studio.notes = "PRIVATE".into();
    p.studio.work.meta.insert("secret".into(), "PRIVATE".into());
    p.studio.work.values.insert("editable".into(), 1);
    p.studio.work.values.insert("count".into(), 3);
    p.studio.work.values.insert("includeMaps".into(), 1);
    for kind in [
        "pack", "world", "variants", "lights", "building", "unity", "share",
    ] {
        let dest = d.join(kind);
        write(&p, kind, &dest).unwrap();
        assert!(write(&p, kind, &dest).is_err());
        let doc: Value =
            serde_json::from_slice(&fs::read(dest.join("Manifest.json")).unwrap()).unwrap();
        assert!(!doc.to_string().contains("PRIVATE"));
        for row in doc["files"].as_array().unwrap() {
            assert_eq!(
                fs::metadata(dest.join(row["file"].as_str().unwrap()))
                    .unwrap()
                    .len(),
                row["bytes"].as_u64().unwrap()
            )
        }
    }
    let pack = fs::read_to_string(d.join("pack/Tilekin.tilepack")).unwrap();
    assert!(!pack.contains("PRIVATE"));
    let project: Value = serde_json::from_str(&pack).unwrap();
    let items = library(d, "install", &json!({"project":project})).unwrap();
    assert_eq!(items[0]["name"], p.name);
    let a = json!({"id":1});
    assert_eq!(library(d, "star", &a).unwrap()[0]["star"], true);
    assert_eq!(library(d, "get", &a).unwrap(), project);
    assert_eq!(library(d, "remove", &a).unwrap(), json!([]))
}
