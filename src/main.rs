#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]
mod ase;
mod automation;
mod core;
mod export;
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
    if fs::metadata(path).map_err(err)?.len() > 16 * 1024 * 1024 {
        return Err("Choose a file under 16 MB.".into());
    }
    fs::read(path).map_err(err)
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
    let conn = rusqlite::Connection::open(path.join("Library.sqlite3")).map_err(err)?;
    conn.execute_batch("CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY, label TEXT NOT NULL, payload TEXT NOT NULL);").map_err(err)?;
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
    match op.as_str() {
        "preview" | "validate" | "catalog" | "propose" => {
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
        "open" => {
            let Some(f) = rfd::AsyncFileDialog::new()
                .add_filter("Tilekin or Unity JSON", &["tilekin", "json"])
                .pick_file()
                .await
            else {
                return Ok(Value::Null);
            };
            let v: Value = serde_json::from_slice(&read(f.path())?).map_err(err)?;
            let p = Project::read(v)?;
            let mut d = state.lock().map_err(err)?;
            d.file = if f.path().extension().is_some_and(|e| e == "tilekin") {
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
                png(&p.atlas())
            } else {
                serde_json::to_vec(&p).map_err(err)?
            };
            export::atomic(&path, &bytes)?;
            if !img {
                state.lock().map_err(err)?.file = Some(path.clone())
            }
            Ok(json!(path))
        }
        "export" | "sync" => {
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
        .invoke_handler(tauri::generate_handler![action])
        .run(tauri::generate_context!())
        .expect("Tilekin desktop startup failed");
}
#[cfg(test)]
mod tests {
    use super::*;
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
