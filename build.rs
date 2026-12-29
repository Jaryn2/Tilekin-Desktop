use std::{env, fs, process::Command};
fn main() {
    let target = env::var("TARGET").unwrap();
    let arch = if target.starts_with("aarch64-") {
        "arm64"
    } else {
        "x64"
    };
    let platform = if target.contains("apple") {
        "osx"
    } else if target.contains("windows") {
        "win"
    } else {
        "linux"
    };
    let rid = format!("{platform}-{arch}");
    let ext = if platform == "win" { ".exe" } else { "" };
    for item in fs::read_dir("renderer").unwrap().flatten() {
        if item.path().is_file() {
            println!("cargo:rerun-if-changed={}", item.path().display());
        }
    }
    let status = Command::new("dotnet")
        .args(["publish", "renderer", "-c", "Release", "-r", &rid])
        .status()
        .expect("Install .NET SDK 8 to compile the offline Advanced renderer");
    assert!(status.success(), "Native renderer build failed");
    fs::create_dir_all("binaries").unwrap();
    fs::copy(
        format!("renderer/bin/Release/net8.0/{rid}/publish/tilekin-weave{ext}"),
        format!("binaries/tilekin-weave-{target}{ext}"),
    )
    .unwrap();
    // tauri-build places the helper next to the CLI and in the native bundle.
    tauri_build::build()
}
