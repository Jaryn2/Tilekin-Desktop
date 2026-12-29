use crate::core::*;
use crate::export::{self, TARGETS};
use serde_json::{json, Value};
use std::{
    env, fs,
    io::{BufRead, Read, Write},
    path::Path,
    process::{Command, Stdio},
};
use wait_timeout::ChildExt;
pub fn proposal(mut p: Project, text: &str, online: bool) -> Res<Project> {
    if text.trim().is_empty() || text.len() > 2000 {
        return Err("Describe the change in 1 to 2,000 characters.".into());
    }
    if online {
        let out = tempfile::tempdir().map_err(err)?;
        let exe="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
        let program = if cfg!(target_os = "macos") && Path::new(exe).exists() {
            exe
        } else {
            "codex"
        };
        let mut state = serde_json::to_value(&p).map_err(err)?;
        let allowed = [
            "name",
            "preset",
            "view",
            "seed",
            "brightness",
            "saturation",
            "contrast",
            "hue",
            "grain",
            "outline",
            "rim",
            "shadow",
            "fps",
            "frames",
            "spread",
            "random",
            "ping",
            "rules",
        ];
        state
            .as_object_mut()
            .unwrap()
            .retain(|key, _| allowed.contains(&key.as_str()));
        let mut schema = json!({"type":"object","properties":{},"required":allowed,"additionalProperties":false});
        for k in allowed {
            schema["properties"][k] = json!({"type":if state[k].is_boolean(){"boolean"}else if state[k].is_string(){"string"}else{"integer"}})
        }
        fs::write(out.path().join("schema.json"), schema.to_string()).map_err(err)?;
        let mut cmd = Command::new(program)
            .current_dir(out.path())
            .args([
                "exec",
                "--ephemeral",
                "--skip-git-repo-check",
                "--sandbox",
                "read-only",
                "--no-subagents",
                "--disable",
                "shell_tool",
                "--disable",
                "apps",
                "--disable",
                "plugins",
                "--output-schema",
                "schema.json",
                "--output-last-message",
                "answer.json",
                "-",
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| "Install the Codex CLI and sign in before using Codex.".to_string())?;
        let sets = &serde_json::from_str::<Value>(LIB).unwrap()["sets"];
        writeln!(cmd.stdin.take().unwrap(),"Return a Tilekin settings proposal. Preserve unrequested values. preset is a zero-based index of {sets}, or 12 for custom. view terrain/platform/iso. hue -180..180, brightness/saturation/contrast -100..100, grain/outline/rim/shadow 0..100, fps 1..30, frames 1..8, spread 0..75, seed 0..99999999, rules 0/4/8. Current {state}. Request {text}").map_err(err)?;
        match cmd
            .wait_timeout(std::time::Duration::from_secs(120))
            .map_err(err)?
        {
            Some(status) if status.success() => {}
            Some(_) => {
                return Err(
                    "Codex could not generate settings. Check CLI sign-in or try offline mode."
                        .into(),
                )
            }
            None => {
                let _ = cmd.kill();
                let _ = cmd.wait();
                return Err("Codex timed out. The current design is unchanged.".into());
            }
        }
        let edits: Value =
            serde_json::from_slice(&fs::read(out.path().join("answer.json")).map_err(err)?)
                .map_err(err)?;
        let mut base = serde_json::to_value(&p).map_err(err)?;
        for k in allowed {
            base[k] = edits[k].clone()
        }
        if edits["preset"] != p.preset {
            base["source"] = json!([])
        }
        return Project::read(base);
    }
    let q = text.to_lowercase();
    let names = [
        "grass|forest|meadow|moss",
        "ice|snow|frost",
        "lava|fire|ember",
        "tea|pink|cherry",
        "ruins|sunken",
        "sand|desert",
        "moon|swamp|marsh",
        "orchard|apple",
        "pier|dock|wood",
        "mine|cave",
        "rift|crystal",
        "honey|gold",
    ];
    for (i, tags) in names.iter().enumerate() {
        if tags.split('|').any(|k| q.contains(k)) {
            p.preset = i;
            p.source.clear();
            break;
        }
    }
    if q.contains("platform") {
        p.view = "platform".into()
    } else if q.contains("iso") {
        p.view = "iso".into()
    } else if q.contains("top") {
        p.view = "terrain".into()
    }
    if q.contains("dark") || q.contains("night") {
        p.brightness = -22
    }
    if q.contains("bright") {
        p.brightness = 15
    }
    if q.contains("warm") {
        p.hue = -22
    }
    if q.contains("cool") {
        p.hue = 24
    }
    if q.contains("grain") {
        p.grain = 42
    }
    if q.contains("outline") {
        p.outline = 30
    }
    if q.contains("animat") {
        p.frames = 4
    }
    if q.contains("random") {
        p.random = true;
        p.spread = 15
    }
    if q.contains("slow") {
        p.fps = 3
    }
    if q.contains("fast") {
        p.fps = 12
    }
    if q.contains("static") {
        p.frames = 1
    }
    if q.contains("no rules") {
        p.rules = 0
    }
    if q.contains("4-way") {
        p.rules = 4
    }
    if q.contains("8-way") {
        p.rules = 8
    }
    for w in q.split_whitespace().collect::<Vec<_>>().windows(2) {
        if let Ok(n) = w[0].parse::<u32>() {
            if w[1].starts_with("fps") {
                p.fps = n
            }
            if w[1].starts_with("frame") {
                p.frames = n
            }
        }
    }
    p.validate()?;
    Ok(p)
}
pub fn operation(name: &str, args: Value) -> Res<Value> {
    let p = if let Some(v) = args.get("project") {
        Project::read(v.clone())?
    } else {
        Project::default()
    };
    match name {
        "catalog" => Ok(
            json!({"library":serde_json::from_str::<Value>(LIB).unwrap(),"targets":TARGETS,"project":p}),
        ),
        "propose" => Ok(json!(proposal(
            p,
            args["prompt"].as_str().unwrap_or(""),
            false
        )?)),
        "preview" => Ok(p.preview()),
        "validate" => Ok(
            json!({"valid":true,"frames":p.timeline(),"cells":p.cells.len(),"tiles":64*p.frames}),
        ),
        _ => Err("Unknown operation.".into()),
    }
}
fn rpc(v: Value) -> Option<Value> {
    let id = v.get("id")?;
    let method = v["method"].as_str().unwrap_or("");
    let ok = |result: Value| Some(json!({"jsonrpc":"2.0","id":id,"result":result}));
    let error = |code: i32, msg: &str| {
        Some(json!({"jsonrpc":"2.0","id":id,"error":{"code":code,"message":msg}}))
    };
    match method {
        "initialize" => ok(
            json!({"protocolVersion":"2025-06-18","capabilities":{"tools":{}},"serverInfo":{"name":"tilekin-studio","version":env!("CARGO_PKG_VERSION")}}),
        ),
        "ping" => ok(json!({})),
        "tools/list" => ok(
            json!({"tools":(["catalog","propose","validate","preview"]).map(|name|json!({"name":name,"description":match name{"catalog"=>"Get presets and default document","propose"=>"Return a new document from an offline terrain prompt","preview"=>"Render a PNG atlas",_=>"Validate a Tilekin document"},"inputSchema":{"type":"object","properties":{"project":{"type":"object"},"prompt":{"type":"string"}}}}))}),
        ),
        "tools/call" => {
            let name = v["params"]["name"].as_str().unwrap_or("");
            match operation(name, v["params"]["arguments"].clone()) {
                Ok(val) if name == "preview" => ok(
                    json!({"content":[{"type":"image","mimeType":"image/png","data":val["image"]}]}),
                ),
                Ok(val) => ok(json!({"content":[{"type":"text","text":val.to_string()}]})),
                Err(e) => ok(json!({"isError":true,"content":[{"type":"text","text":e}]})),
            }
        }
        _ => error(-32601, "Unknown method"),
    }
}
fn serve() -> Res<()> {
    let server = tiny_http::Server::http("127.0.0.1:0").map_err(err)?;
    let host = server.server_addr().to_string();
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(err)?;
    let key = bytes.iter().map(|x| format!("{x:02x}")).collect::<String>();
    eprintln!("http://{host}\nBearer {key}");
    for mut req in server.incoming_requests() {
        let header = |k: &str| {
            req.headers()
                .iter()
                .find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(k))
                .map(|h| h.value.as_str())
        };
        let (status, val) = if header("Origin").is_some()
            || header("Host") != Some(host.as_str())
            || header("Authorization") != Some(&format!("Bearer {key}"))
        {
            (403, json!({"error":"Access denied"}))
        } else if req.method() != &tiny_http::Method::Post {
            (405, json!({"error":"POST required"}))
        } else if req.body_length().unwrap_or(usize::MAX) > 2_000_000 {
            (413, json!({"error":"Use Content-Length up to 2 MB"}))
        } else {
            let mut b = vec![];
            let op = req.url().strip_prefix("/v1/").unwrap_or("").to_string();
            match req
                .as_reader()
                .take(2_000_001)
                .read_to_end(&mut b)
                .map_err(err)
                .and_then(|_| serde_json::from_slice(&b).map_err(err))
                .and_then(|a| operation(&op, a))
            {
                Ok(v) => (200, v),
                Err(e) => (400, json!({"error":e})),
            }
        };
        let _ = req.respond(
            tiny_http::Response::from_string(val.to_string())
                .with_status_code(status)
                .with_header(
                    tiny_http::Header::from_bytes("Content-Type", "application/json").unwrap(),
                ),
        );
    }
    Ok(())
}
pub fn cli(args: &[String]) -> Res<()> {
    match args[1].as_str() {
        "mcp" => {
            let mut input = std::io::stdin().lock();
            loop {
                let mut buf = vec![];
                if (&mut input)
                    .take(2_000_001)
                    .read_until(b'\n', &mut buf)
                    .map_err(err)?
                    == 0
                {
                    break;
                }
                if buf.len() > 2_000_000 {
                    return Err("MCP message too long".into());
                }
                let answer = match serde_json::from_slice(&buf) {
                    Ok(v) => rpc(v),
                    Err(_) => Some(
                        json!({"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Invalid JSON"}}),
                    ),
                };
                if let Some(msg) = answer {
                    println!("{msg}")
                }
            }
        }
        "serve" => serve()?,
        "export" if args.len() >= 4 => {
            let p = Project::read(
                serde_json::from_slice(&fs::read(&args[2]).map_err(err)?).map_err(err)?,
            )?;
            let targets = if args.len() == 4 {
                TARGETS.map(String::from).to_vec()
            } else {
                args[4..].to_vec()
            };
            export::export(&p, Path::new(&args[3]), &targets)?
        }
        "render" if args.len() == 4 => {
            let p = Project::read(
                serde_json::from_slice(&fs::read(&args[2]).map_err(err)?).map_err(err)?,
            )?;
            export::atomic(Path::new(&args[3]), &png(&p.atlas()))?
        }
        "rpc" => {
            let v: Value = serde_json::from_reader(std::io::stdin()).map_err(err)?;
            println!(
                "{}",
                operation(v["op"].as_str().unwrap_or(""), v["args"].clone())?
            )
        }
        "default" => println!("{}", json!(Project::default())),
        _ => {
            return Err(
                "Use default, render FILE PNG, export FILE DIR [targets], rpc, mcp or serve".into(),
            )
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "Uses a signed-in Codex CLI request with a synthetic project"]
    fn codex_preview() {
        let p = Project::default();
        let q = proposal(
            p.clone(),
            "Make the terrain Frostfall snow with 3 frames at 8 fps. Keep all map data.",
            true,
        )
        .unwrap();
        assert_eq!((q.preset, q.frames, q.fps), (1, 3, 8));
        assert_eq!(p.cells, q.cells);
    }
}
