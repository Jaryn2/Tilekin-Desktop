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
        writeln!(cmd.stdin.take().unwrap(),"Return a Tilekin settings proposal. Preserve unrequested values. preset is a zero-based index of {sets}, or 12 for custom. view terrain/platform/iso. hue -180..180, brightness/saturation/contrast -100..100, grain/outline/rim/shadow 0..100, fps 1..60, frames 1..16, spread 0..75, seed 0..99999999, rules 0/4/8. Current {state}. Request {text}").map_err(err)?;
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
            base["studio"]["effects"]["catalog"] = json!(0);
            base["studio"]["work"]["advanced"] = Value::Null;
            base["studio"]["work"]["values"]["recipe"] = json!(0);
            base["studio"]["work"]["sequence"] = json!([]);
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
            p.studio.effects.remove("catalog");
            p.studio.work.advanced = Value::Null;
            p.preset = i;
            p.studio.work.values.remove("recipe");
            p.studio.work.sequence.clear();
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
    for (cue, key, value) in [
        ("winter", "snow", 90),
        ("autumn", "warmth", 24),
        ("rain", "rain", 48),
        ("fireflies", "sparks", 40),
        ("brick", "bricks", 1),
        ("ladder", "ladder", 1),
        ("slope", "slope", 50),
        ("moss", "moss", 45),
        ("weathered", "cracks", 28),
        ("foam", "join", 2),
    ] {
        if q.contains(cue) {
            p.studio.effects.insert(key.into(), value);
        }
    }
    if q.contains("foam") {
        p.studio.effects.insert("border".into(), 3);
        p.studio.effects.insert("mix".into(), 70);
    }
    if q.contains("vivid") {
        p.saturation = 35
    }
    if q.contains("ping-pong") {
        p.ping = true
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
        "performance" => crate::render::service(&p, &args),
        "region" | "building" | "lights" | "batch" | "reference" => {
            crate::delivery::preview(&p, name, &args)
        }
        "catalog" => Ok(
            json!({"library":serde_json::from_str::<Value>(LIB).unwrap(),"targets":TARGETS,"collection":crate::catalog::catalog(),"project":p}),
        ),
        "propose" => Ok(json!(proposal(
            p,
            args["prompt"].as_str().unwrap_or(""),
            false
        )?)),
        "junction" => Ok(json!(enc(&p
            .studio
            .junction
            .render(p.size, args["frame"].as_u64().unwrap_or(0) as u32)))),
        "advanced" => Ok(json!(crate::advanced::select(
            &p,
            args["kind"].as_str().unwrap_or("preset"),
            args["index"].as_u64().unwrap_or(0) as usize
        )?)),
        "preview" => p.preview(
            args["season"].as_u64().unwrap_or(1) as u32,
            args["light"].as_u64().unwrap_or(0) as u32,
        ),
        "inspect" => p.inspect(),
        "palette" => {
            let mut counts = std::collections::BTreeMap::new();
            for c in p.render()?.pixels() {
                let k = crate::studio::rgb(*c);
                if k >= 0 {
                    *counts.entry(k).or_insert(0usize) += 1
                }
            }
            let mut inks: Vec<_> = counts.into_iter().collect();
            inks.sort_by_key(|&(k, n)| (std::cmp::Reverse(n), k));
            Ok(json!(inks
                .into_iter()
                .take(6)
                .map(|(k, _)| k)
                .collect::<Vec<_>>()))
        }
        "variants" => Ok(json!((0..3)
            .map(|i| Project {
                seed: hash(i, 3, p.seed),
                ..p.clone()
            })
            .collect::<Vec<_>>())),
        "rules" => {
            Ok(json!({"coverage":p.coverage(),"lookup":p.lookup(),"custom":p.studio.custom}))
        }
        "describe" => Ok(
            json!({"name":p.name,"advanced":p.studio.work.advanced,"layers":p.studio.layers,"rules":p.rules,"view":p.view,"size":p.size,"frames":p.frames,"timeline":p.timeline(),"targets":TARGETS}),
        ),
        "patch" => {
            let mut value = json!(p);
            let edits = args["edits"]
                .as_object()
                .ok_or("Pass a JSON object in edits")?;
            for (k, v) in edits {
                if matches!(k.as_str(), "schema" | "legacy") || value.get(k).is_none() {
                    return Err("Unsupported project field".into());
                }
                value[k] = v.clone()
            }
            Ok(json!(Project::read(value)?))
        }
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
        "tools/list" => {
            let mut names = vec![
                "catalog", "propose", "validate", "preview", "inspect", "palette", "variants",
                "rules", "describe", "patch",
            ];
            if env::var_os("TILEKIN_PORT").is_some() {
                names.extend(["list", "create", "request_export", "status"])
            }
            ok(
                json!({"tools":names.into_iter().map(|name|json!({"name":name,"description":match name{
        "catalog"=>"Get presets and default document","propose"=>"Propose offline changes with prompt. In a live session this creates a new copy.","preview"=>"Render a PNG atlas","inspect"=>"Check seams and animation","palette"=>"Extract six dominant inks","variants"=>"Create three seeded alternatives","rules"=>"Check 256 neighbor masks","describe"=>"Inspect layers and timing","patch"=>"Apply fields from edits to a copy","list"=>"List shared copies and tickets","create"=>"Share a new candidate in the editor","request_export"=>"Ask for a human-approved export of copy id to target","status"=>"Read export ticket status",_=>"Validate a Tilekin document"},"inputSchema":{"type":"object","properties":{"project":{"type":"object"},"prompt":{"type":"string"},"edits":{"type":"object"},"id":{"type":"integer"},"target":{"type":"string"},"ticket":{"type":"integer"}}}})).collect::<Vec<_>>()}),
            )
        }
        "tools/call" => {
            let name = v["params"]["name"].as_str().unwrap_or("");
            let a = v["params"]["arguments"].clone();
            match if env::var_os("TILEKIN_PORT").is_some() {
                crate::connect::proxy(name, a)
            } else {
                operation(name, a)
            } {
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
    let key = token()?;
    eprintln!("http://{}\nBearer {key}", server.server_addr());
    listen(server, key, None)
}
pub fn token() -> Res<String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(err)?;
    Ok(bytes.iter().map(|x| format!("{x:02x}")).collect())
}
pub fn listen(
    server: tiny_http::Server,
    key: String,
    session: Option<crate::connect::Live>,
) -> Res<()> {
    let host = server.server_addr().to_string();
    loop {
        if let Some(s) = &session {
            if !s.lock().map_err(err)?.active {
                return Ok(());
            }
        }
        let Some(mut req) = server
            .recv_timeout(std::time::Duration::from_millis(300))
            .map_err(err)?
        else {
            continue;
        };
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
                .and_then(|a| {
                    if let Some(s) = &session {
                        crate::connect::remote(s, &op, a)
                    } else {
                        operation(&op, a)
                    }
                }) {
                Ok(v) => (200, v),
                Err(e) => (400, json!({"error":e})),
            }
        };
        let _ = req.respond(
            tiny_http::Response::from_string(val.to_string())
                .with_chunked_threshold(usize::MAX)
                .with_status_code(status)
                .with_header(
                    tiny_http::Header::from_bytes("Content-Type", "application/json").unwrap(),
                ),
        );
    }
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
        "deliver" if args.len() == 5 => {
            let p = Project::read(
                serde_json::from_slice(&crate::read(Path::new(&args[2]))?).map_err(err)?,
            )?;
            crate::delivery::write(&p, &args[3], Path::new(&args[4]))?
        }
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
            export::atomic(Path::new(&args[3]), &png(&p.render()?))?
        }
        "rpc" => {
            let v: Value = serde_json::from_reader(std::io::stdin()).map_err(err)?;
            println!(
                "{}",
                if v["op"] == "module" {
                    crate::plugins::run(&v["args"])?
                } else {
                    operation(v["op"].as_str().unwrap_or(""), v["args"].clone())?
                }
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
