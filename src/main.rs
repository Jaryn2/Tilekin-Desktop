#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]
mod advanced;
mod ase;
mod automation;
mod catalog;
mod connect;
mod core;
mod delivery;
mod edge;
mod export;
mod forge;
mod junction;
mod maps;
mod motion;
mod plugins;
mod render;
mod studio;
mod style;
mod work;
mod world;
use crate::core::*;
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::Manager;
#[derive(Default)]
struct Dest {
    file: Option<PathBuf>,
    folder: Option<PathBuf>,
}
fn read(path: &Path) -> Res<Vec<u8>> {
    if fs::metadata(path).map_err(err)?.len() > 64 * 1024 * 1024 {
        return Err("Choose a file under 64 MB.".into());
    }
    fs::read(path).map_err(err)
}
fn backup_project(path: &Path, bytes: &[u8]) -> Res<()> {
    if !path.is_file() {
        return Ok(());
    }
    let old = read(path)?;
    if old == bytes {
        return Ok(());
    }
    let backup = path.with_extension("previous.tilekin");
    let owner = path.with_extension("previous.owner");
    let label = format!(
        "Tilekin backup for {}",
        path.file_name().unwrap_or_default().to_string_lossy()
    );
    if backup.is_symlink()
        || owner.is_symlink()
        || ((backup.exists() || owner.exists())
            && fs::read(&owner).ok().as_deref() != Some(label.as_bytes()))
    {
        return Err("A previous copy with that name already exists. Use Save As.".into());
    }
    if !owner.exists() {
        export::atomic(&owner, label.as_bytes())?
    }
    export::atomic(&backup, &old)
}
fn safe(s: &str) -> String {
    s.chars()
        .take(60)
        .map(|c| {
            if c.is_alphanumeric() || c == '-' || c == ' ' {
                c
            } else {
                '_'
            }
        })
        .collect()
}
fn db(path: &Path, op: &str, a: &Value) -> Res<Value> {
    fs::create_dir_all(path).map_err(err)?;
    let mut conn = rusqlite::Connection::open(path.join("Studio3.sqlite3")).map_err(err)?;
    conn.busy_timeout(std::time::Duration::from_secs(4))
        .map_err(err)?;
    let previous = if path.join("Studio2.sqlite3").is_file() {
        path.join("Studio2.sqlite3")
    } else {
        path.join("Library.sqlite3")
    };
    if conn
        .query_row("PRAGMA user_version", [], |row| row.get::<_, i32>(0))
        .map_err(err)?
        == 0
    {
        let tx = conn.transaction().map_err(err)?;
        tx.execute_batch("CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY, label TEXT NOT NULL, payload TEXT NOT NULL);").map_err(err)?;
        if previous.is_file() {
            let old = rusqlite::Connection::open_with_flags(
                previous,
                rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
            )
            .map_err(err)?;
            let mut query = old
                .prepare("SELECT id,label,payload FROM library")
                .map_err(err)?;
            let mut rows = query.query([]).map_err(err)?;
            while let Some(row) = rows.next().map_err(err)? {
                tx.execute(
                    "INSERT OR IGNORE INTO library VALUES(?1,?2,?3)",
                    rusqlite::params![
                        row.get::<_, i64>(0).map_err(err)?,
                        row.get::<_, String>(1).map_err(err)?,
                        row.get::<_, String>(2).map_err(err)?
                    ],
                )
                .map_err(err)?;
            }
        }
        tx.execute_batch("PRAGMA user_version=2").map_err(err)?;
        tx.commit().map_err(err)?;
    }

    match op {
        "snapshot" | "draft" => {
            let p = Project::read(a["project"].clone())?;
            let v = json!(p).to_string();
            if op == "draft" {
                conn.execute(
                    "INSERT OR REPLACE INTO library VALUES(0,'Last draft',?1)",
                    [v],
                )
                .map_err(err)?;
            } else {
                let label = a["label"].as_str().unwrap_or("").trim();
                if label.is_empty() {
                    return Err("Name this version first.".into());
                }
                conn.execute(
                    "INSERT INTO library(label,payload) VALUES(?1,?2)",
                    [label, &v],
                )
                .map_err(err)?;
            }
            Ok(json!(true))
        }
        "versions" => {
            let mut q = conn
                .prepare("SELECT id,label FROM library ORDER BY id DESC")
                .map_err(err)?;
            let rows = q
                .query_map([], |r| {
                    Ok(json!({"id":r.get::<_,i64>(0)?,"label":r.get::<_,String>(1)?}))
                })
                .map_err(err)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(err)?;
            Ok(json!(rows))
        }
        _ => {
            let v: String = conn
                .query_row(
                    "SELECT payload FROM library WHERE id=?1",
                    [a["id"].as_i64().unwrap_or(0)],
                    |r| r.get(0),
                )
                .map_err(err)?;
            Project::read(serde_json::from_str(&v).map_err(err)?).map(|p| json!(p))
        }
    }
}
#[tauri::command]
async fn action(app: tauri::AppHandle, op: String, args: Value) -> Res<Value> {
    let state = app.state::<Mutex<Dest>>();
    let project = || Project::read(args["project"].clone());
    let conn = app.state::<connect::Connection>();
    let live = conn.0.lock().map_err(err)?.clone();
    match op.as_str() {
        "module" => tauri::async_runtime::spawn_blocking(move || plugins::run(&args))
            .await
            .map_err(err)?,
        "download" => {
            use base64::Engine;
            let name = safe(args["name"].as_str().unwrap_or("Tilekin"));
            let suffix = match args["type"].as_str() {
                Some("png") => "png",
                Some("bin") => "bin",
                Some("csv") => "csv",
                _ => "json",
            };
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(args["payload"].as_str().unwrap_or_default())
                .map_err(err)?;
            if bytes.is_empty() || bytes.len() > 64 * 1024 * 1024 {
                return Err("Use a nonempty file below 64 MiB.".into());
            }
            let Some(file) = rfd::AsyncFileDialog::new()
                .set_file_name(format!("{name}.{suffix}"))
                .add_filter(suffix, &[suffix])
                .save_file()
                .await
            else {
                return Ok(Value::Null);
            };
            export::atomic(file.path(), &bytes)?;
            Ok(json!(true))
        }

        "exchange" => {
            let path = app.path().app_data_dir().map_err(err)?;
            let mut action = args["action"].as_str().unwrap_or("list").to_owned();
            let mut args = args;
            if action == "import" {
                let Some(f) = rfd::AsyncFileDialog::new()
                    .add_filter("Tilekin pack", &["tilepack", "tilekin"])
                    .pick_file()
                    .await
                else {
                    return Ok(Value::Null);
                };
                args["project"] = serde_json::from_slice(&read(f.path())?).map_err(err)?;
                action = "install".into();
            }
            tauri::async_runtime::spawn_blocking(move || delivery::library(&path, &action, &args))
                .await
                .map_err(err)?
        }
        "deliver" => {
            let p = project()?;
            let kind = args["kind"].as_str().unwrap_or("").to_owned();
            let Some(parent) = rfd::AsyncFileDialog::new()
                .set_title("Choose a folder for a fresh delivery")
                .pick_folder()
                .await
            else {
                return Ok(Value::Null);
            };
            let title = if kind == "pack" {
                p.studio.work.meta.get("pack").unwrap_or(&p.name)
            } else {
                &p.name
            };
            let path = parent
                .path()
                .join(format!("{} - {}", safe(title), safe(&kind)));
            tauri::async_runtime::spawn_blocking(move || {
                delivery::write(&p, &kind, &path)?;
                Ok(json!(path))
            })
            .await
            .map_err(err)?
        }
        "performance" | "advanced" | "region" | "building" | "lights" | "batch" | "reference" => {
            tauri::async_runtime::spawn_blocking(move || automation::operation(&op, args))
                .await
                .map_err(err)?
        }
        "connect" => connect::start(&conn),
        "disconnect" => {
            let mut s = live.lock().map_err(err)?;
            *s = Default::default();
            s.local("connection", &args)
        }
        "approve" => connect::approve(live, &args).await,
        "connection" | "share" | "review" | "decline" | "permissions" | "config" => {
            live.lock().map_err(err)?.local(&op, &args)
        }
        "junction" | "inspect" | "palette" | "variants" | "rules" | "patch" | "describe"
        | "preview" | "validate" | "catalog" | "propose" => {
            tauri::async_runtime::spawn_blocking(move || automation::operation(&op, args))
                .await
                .map_err(err)?
        }
        "codex" => {
            let p = project()?;
            tauri::async_runtime::spawn_blocking(move || {
                automation::proposal(p, args["prompt"].as_str().unwrap_or(""), true)
                    .map(|p| json!(p))
            })
            .await
            .map_err(err)?
        }
        "snapshot" | "versions" | "restore" | "draft" => {
            db(&app.path().app_data_dir().map_err(err)?, &op, &args)
        }
        "importStyle" => {
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("Tilekin art style", &["json"])
                .pick_file()
                .await
            else {
                return Ok(Value::Null);
            };
            let bytes = read(f.path())?;
            let v: Value =
                serde_json::from_slice(bytes.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(&bytes))
                    .map_err(err)?;
            let a: style::Art = serde_json::from_value(v["style"].clone())
                .map_err(|_| "Choose a Tilekin style JSON file. For designs, use File → Open.")?;
            a.check()?;
            Ok(json!(a))
        }
        "shareDesign" | "savePalette" => {
            let (name, data) = if op == "shareDesign" {
                let p = project()?;
                (format!("{}.json", safe(&p.name)), work::blueprint(&p))
            } else {
                let a = args["colors"].as_array().ok_or("Missing palette")?;
                if a.is_empty()
                    || a.len() > 256
                    || a.iter().any(|v| v.as_u64().is_none_or(|n| n > 0xffffff))
                {
                    return Err("Use 1 to 256 RGB colors".into());
                }
                ("Palette.json".to_owned(), json!({"colors":a}))
            };
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("Tilekin JSON", &["json"])
                .set_file_name(name)
                .save_file()
                .await
            else {
                return Ok(Value::Null);
            };
            if f.path().extension().is_none_or(|v| v != "json") {
                return Err("Choose a .json filename.".into());
            }
            export::atomic(f.path(), &serde_json::to_vec_pretty(&data).map_err(err)?)?;
            Ok(json!(f.path()))
        }
        "exportStyle" => {
            let p = project()?;
            let a = p.studio.look.ok_or("Choose a style first.")?;
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("Tilekin art style", &["json"])
                .set_file_name("Tilekin style.json")
                .save_file()
                .await
            else {
                return Ok(Value::Null);
            };
            if f.path().extension().is_none_or(|v| v != "json") {
                return Err("Choose a .json filename.".into());
            }
            export::atomic(
                f.path(),
                &serde_json::to_vec_pretty(&json!({"style":a})).map_err(err)?,
            )?;
            Ok(json!(f.path()))
        }
        "open" => {
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("Tilekin or Unity JSON", &["tilekin", "json"])
                .pick_file()
                .await
            else {
                return Ok(Value::Null);
            };
            let bytes = read(f.path())?;
            let v: Value =
                serde_json::from_slice(bytes.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(&bytes))
                    .map_err(err)?;
            if v["style"].is_object() {
                return Err("Import style files in Workshop → Styles → Import style.".into());
            }
            let current = v["schema"] == 3;
            let p = Project::read(v)?;
            let mut d = state.lock().map_err(err)?;
            d.file = if current && f.path().extension().is_some_and(|e| e == "tilekin") {
                Some(f.path().into())
            } else {
                None
            };
            d.folder = None;
            Ok(json!(p))
        }
        "new" => {
            *state.lock().map_err(err)? = Dest::default();
            Ok(json!(Project::default()))
        }
        "kit" => {
            let p = project()?;
            let biome = args["biome"]
                .as_u64()
                .filter(|&i| i < 26)
                .ok_or("Choose a biome")? as usize;
            let Some(folder) = rfd::AsyncFileDialog::new()
                .set_title("Choose a parent for 37 coordinated sets")
                .pick_folder()
                .await
            else {
                return Ok(Value::Null);
            };
            let path = folder.path().join(format!("Tilekin Kit - {}", biome + 1));
            let dest = path.clone();
            tauri::async_runtime::spawn_blocking(move || catalog::kit(&p, biome, &dest))
                .await
                .map_err(err)??;
            Ok(json!(path))
        }
        "gif" => {
            let p = project()?;
            let k = args["k"]
                .as_u64()
                .filter(|&k| k < 64)
                .ok_or("Choose a tile")? as u32;
            let Some(file) = rfd::AsyncFileDialog::new()
                .set_file_name(format!("{}-{k}.gif", safe(&p.name)))
                .add_filter("GIF", &["gif"])
                .save_file()
                .await
            else {
                return Ok(Value::Null);
            };
            let path = file.path();
            if path.extension().is_none_or(|e| e != "gif") {
                return Err("Use a .gif filename".into());
            }
            export::atomic(path, &export::tile_gif(&p, k)?)?;
            Ok(json!(path))
        }
        "save" | "copy" | "png" => {
            let p = project()?;
            let img = op == "png";
            let ext = if img { "png" } else { "tilekin" };
            let previous = state.lock().map_err(err)?.file.clone();
            let path = if let Some(f) = previous.filter(|_| op == "save") {
                f
            } else {
                let Some(f) = rfd::AsyncFileDialog::new()
                    .set_file_name(format!("{}.{}", safe(&p.name), ext))
                    .add_filter(ext, &[ext])
                    .save_file()
                    .await
                else {
                    return Ok(Value::Null);
                };
                let path = f.path().to_path_buf();
                if path.extension().is_none_or(|e| e != ext) {
                    return Err(format!("Choose a filename ending in .{ext}"));
                }
                path
            };
            let bytes = if img {
                if p.studio.on("hollow") {
                    png(&studio::hollow(&p.render()?))
                } else {
                    png(&p.render()?)
                }
            } else {
                serde_json::to_vec(&p).map_err(err)?
            };
            if !img && bytes.len() > 64 * 1024 * 1024 {
                return Err(
                    "Project exceeds 64 MiB. Remove some locked frames before saving.".into(),
                );
            }
            if !img {
                backup_project(&path, &bytes)?;
            }
            export::atomic(&path, &bytes)?;
            if !img {
                state.lock().map_err(err)?.file = Some(path.clone())
            }
            Ok(json!(path))
        }
        "export" | "sync" => {
            static WRITER: std::sync::atomic::AtomicBool =
                std::sync::atomic::AtomicBool::new(false);
            use std::sync::atomic::Ordering;
            struct Release;
            impl Drop for Release {
                fn drop(&mut self) {
                    WRITER.store(false, Ordering::Release)
                }
            }
            if WRITER.swap(true, Ordering::AcqRel) {
                return Err("An export is still running. Try again after it finishes.".into());
            }
            let _writer = Release;
            let p = project()?;
            let targets: Vec<String> =
                serde_json::from_value(args["targets"].clone()).map_err(err)?;
            let path = if op == "export" {
                let Some(f) = rfd::AsyncFileDialog::new()
                    .set_title("Choose parent folder for generated assets")
                    .pick_folder()
                    .await
                else {
                    return Ok(Value::Null);
                };
                f.path().join(format!("{} - Tilekin", safe(&p.name)))
            } else {
                state
                    .lock()
                    .map_err(err)?
                    .folder
                    .clone()
                    .ok_or("Choose a destination using Export first.")?
            };
            let folder = path.clone();
            tauri::async_runtime::spawn_blocking(move || export::export(&p, &folder, &targets))
                .await
                .map_err(err)??;
            state.lock().map_err(err)?.folder = Some(path.clone());
            Ok(json!(path))
        }
        _ => Err("Unknown desktop action".into()),
    }
}
fn main() {
    let args: Vec<_> = std::env::args().collect();
    if args.len() > 1 && !args[1].starts_with("-psn_") {
        if let Err(e) = automation::cli(&args) {
            eprintln!("{e}");
            std::process::exit(1)
        }
        return;
    }
    tauri::Builder::default()
        .manage(Mutex::new(Dest::default()))
        .manage(connect::Connection::default())
        .invoke_handler(tauri::generate_handler![action])
        .run(tauri::generate_context!())
        .expect("Tilekin desktop startup failed");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserve_older_projects() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("My.tilekin");
        let other = path.with_extension("previous.tilekin");
        fs::write(&path, b"draft").unwrap();
        fs::write(&other, b"handmade").unwrap();
        assert!(backup_project(&path, b"new").is_err());
        assert_eq!(fs::read(&other).unwrap(), b"handmade");
        fs::remove_file(&other).unwrap();
        backup_project(&path, b"new").unwrap();
        assert_eq!(fs::read(&other).unwrap(), b"draft");
        let mut old = json!(Project::default());
        old["schema"] = json!(1);
        old.as_object_mut().unwrap().remove("studio");
        let file = dir.path().join("Library.sqlite3");
        let original = rusqlite::Connection::open(&file).unwrap();
        original
            .execute_batch("CREATE TABLE library(id INTEGER PRIMARY KEY,label TEXT,payload TEXT)")
            .unwrap();
        original
            .execute(
                "INSERT INTO library VALUES(0,'Draft',?1)",
                [old.to_string()],
            )
            .unwrap();
        drop(original);
        let bytes = fs::read(&file).unwrap();
        let recovered = db(dir.path(), "restore", &json!({"id":0})).unwrap();
        assert_eq!(recovered["schema"], 3);
        db(dir.path(), "draft", &json!({"project":recovered})).unwrap();
        assert_eq!(fs::read(&file).unwrap(), bytes);
    }
    #[test]
    fn library_round_trip() {
        let root = tempfile::tempdir().unwrap();
        let p = json!(Project::default());
        for op in ["snapshot", "draft"] {
            db(root.path(), op, &json!({"label":"Named","project":p})).unwrap();
        }
        assert_eq!(
            db(root.path(), "versions", &json!({}))
                .unwrap()
                .as_array()
                .unwrap()
                .len(),
            2
        );
        assert_eq!(db(root.path(), "restore", &json!({"id":1})).unwrap(), p)
    }
    #[test]
    fn export_preflight() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        std::fs::create_dir(root.join("Godot")).unwrap();
        let res = export::export(&Project::default(), root, &["Unity".into(), "Godot".into()]);
        assert!(res.is_err());
        assert!(!root.join("Unity").exists());
    }
    #[test]
    fn all_outputs() {
        let root = tempfile::tempdir().unwrap();
        let p = Project::default();
        let targets = export::TARGETS.map(String::from);
        export::export(&p, root.path(), &targets).unwrap();
        for t in &targets {
            assert!(root.path().join(t).join("Map.json").exists())
        }
        assert!(export::export(&p, root.path(), &["../".into()]).is_err());
    }
}
