// A temporary, explicitly shared workspace. Only native UI commands may grant
// permissions or write exports. The loopback protocol has no file paths.
use crate::{automation, core::*};
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    net::{Ipv4Addr, TcpStream},
    sync::{Arc, Mutex},
    time::Duration,
};
#[derive(Default)]
pub struct Session {
    pub active: bool,
    pub suggest: bool,
    pub request: bool,
    copies: Vec<Project>,
    tickets: Vec<(usize, String, String)>,
    pub config: Value,
}
pub type Live = Arc<Mutex<Session>>;
#[derive(Default)]
pub struct Connection(pub Mutex<Live>);
impl Session {
    fn copy(&mut self, mut p: Project) -> Res<Value> {
        if self.copies.len() >= 16 {
            return Err("All 16 slots are full. Restart the connection to clear them.".into());
        }
        p.legacy = None;
        p.studio.notes.clear();
        if serde_json::to_vec(&p).map_err(err)?.len() > 2_000_000 {
            return Err("Share a smaller project (up to 2 MB).".into());
        }
        let id = self.copies.len();
        let name = p.name.clone();
        self.copies.push(p);
        Ok(json!({"id":id,"name":name}))
    }
    fn listing(&self) -> Value {
        json!({"active":self.active,"suggest":self.suggest,"request":self.request,
    "copies":self.copies.iter().enumerate().map(|(id,p)|json!({"id":id,"name":p.name,"size":p.size,"frames":p.frames})).collect::<Vec<_>>(),
    "tickets":self.tickets.iter().enumerate().map(|(ticket,(id,target,status))|json!({"ticket":ticket,"id":id,"target":target,"status":status})).collect::<Vec<_>>()})
    }
    fn project(&self, args: &Value) -> Res<Project> {
        args["id"]
            .as_u64()
            .and_then(|i| self.copies.get(i as usize))
            .cloned()
            .ok_or("Choose an existing shared copy.".into())
    }
    pub fn local(&mut self, op: &str, args: &Value) -> Res<Value> {
        if op == "connection" {
            return Ok(self.listing());
        }
        if !self.active {
            return Err("Connection closed.".into());
        }
        match op {
            "config" => return Ok(self.config.clone()),
            "permissions" => {
                self.suggest = args["suggest"] == true;
                self.request = args["request"] == true;
            }
            "share" => return self.copy(Project::read(args["project"].clone())?),
            "review" => return Ok(json!(self.project(args)?)),
            "decline" => {
                let row = self
                    .tickets
                    .get_mut(args["ticket"].as_u64().ok_or("Missing ticket")? as usize)
                    .ok_or("Unknown ticket")?;
                if row.2 != "Pending" {
                    return Err("Request already closed.".into());
                }
                row.2 = "Declined".into();
            }
            _ => return Err("Unknown local command".into()),
        }
        Ok(self.listing())
    }
}
pub fn remote(live: &Live, op: &str, mut a: Value) -> Res<Value> {
    if !a.is_object() {
        return Err("Pass a JSON object.".into());
    }
    let mut s = live.lock().map_err(err)?;
    if !s.active {
        return Err("Connection closed".into());
    }
    match op {
        "list" => return Ok(s.listing()),
        "status" => {
            return s
                .tickets
                .get(a["ticket"].as_u64().ok_or("Specify a ticket")? as usize)
                .map(|v| json!({"status":v.2}))
                .ok_or("Unknown ticket".into())
        }
        "request_export" => {
            if !s.request || s.tickets.len() >= 32 {
                return Err("Export requests are disabled or full.".into());
            }
            s.project(&a)?;
            let target = a["target"]
                .as_str()
                .filter(|t| crate::export::TARGETS.contains(t))
                .ok_or("Choose a valid export target")?;
            let ticket = s.tickets.len();
            s.tickets.push((
                a["id"].as_u64().unwrap() as usize,
                target.into(),
                "Pending".into(),
            ));
            return Ok(json!({"ticket":ticket,"status":"Pending"}));
        }
        "create" | "patch" | "propose" if !s.suggest => {
            return Err("Enable suggestions in Studio first.".into())
        }
        _ => {}
    }
    if a.get("id").is_some() {
        a["project"] = json!(s.project(&a)?)
    }
    if op == "create" {
        return s.copy(if a["project"].is_null() {
            Project::default()
        } else {
            Project::read(a["project"].clone())?
        });
    }
    drop(s);
    let result = automation::operation(op, a)?;
    if op == "patch" || op == "propose" {
        let mut s = live.lock().map_err(err)?;
        if !s.active || !s.suggest {
            return Err("Permission revoked".into());
        }
        return s.copy(Project::read(result)?);
    }
    Ok(result)
}
pub async fn approve(live: Live, a: &Value) -> Res<Value> {
    let t = a["ticket"].as_u64().ok_or("Unknown ticket")? as usize;
    let (p, target) = {
        let s = live.lock().map_err(err)?;
        let (i, target, status) = s.tickets.get(t).ok_or("Unknown ticket")?;
        if status != "Pending" || !s.active || !s.request {
            return Err("Request closed or disabled".into());
        }
        (s.copies[*i].clone(), target.clone())
    };
    let Some(f) = rfd::AsyncFileDialog::new()
        .set_title(format!("Approve {target} export of {}", p.name))
        .pick_folder()
        .await
    else {
        return Ok(Value::Null);
    };
    let root = f.path().join(format!(
        "{} - Tilekin request {}",
        crate::safe(&p.name),
        t + 1
    ));
    let mut s = live.lock().map_err(err)?;
    if !s.active || !s.request || s.tickets[t].2 != "Pending" {
        return Err("Request closed".into());
    }
    std::fs::create_dir(&root).map_err(|e| format!("Choose a new destination. {e}"))?;
    crate::export::export(&p, &root, &[target])?;
    s.tickets[t].2 = "Exported".into();
    Ok(json!(root))
}
pub fn start(conn: &Connection) -> Res<Value> {
    let mut current = conn.0.lock().map_err(err)?;
    let server = tiny_http::Server::http("127.0.0.1:0").map_err(err)?;
    let port = server
        .server_addr()
        .to_ip()
        .ok_or("Cannot bind local port")?
        .port();
    let key = automation::token()?;
    let config = json!({"mcpServers":{"tilekin":{"command":std::env::current_exe().map_err(err)?,"args":["mcp"],"env":{"TILEKIN_PORT":port.to_string(),"TILEKIN_TOKEN":key}}}});
    current.lock().map_err(err)?.active = false;
    let session = Session {
        active: true,
        config,
        ..Default::default()
    };
    let result = session.listing();
    *current = Arc::new(Mutex::new(session));
    let live = current.clone();
    std::thread::spawn(move || {
        let _ = automation::listen(server, key, Some(live));
    });
    Ok(result)
}
pub fn proxy(name: &str, a: Value) -> Res<Value> {
    if !name.bytes().all(|c| c.is_ascii_lowercase() || c == b'_') || name.len() > 64 {
        return Err("Invalid operation".into());
    }
    let port = std::env::var("TILEKIN_PORT")
        .map_err(err)?
        .parse::<u16>()
        .map_err(err)?;
    let token = std::env::var("TILEKIN_TOKEN").map_err(err)?;
    if token.len() != 64 || !token.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Invalid connection key".into());
    }
    let mut socket = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).map_err(err)?;
    socket
        .set_read_timeout(Some(Duration::from_secs(60)))
        .map_err(err)?;
    let body = if a.is_null() {
        "{}".into()
    } else {
        a.to_string()
    };
    write!(socket,"POST /v1/{name} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nAuthorization: Bearer {token}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",body.len()).map_err(err)?;
    let mut res = String::new();
    socket
        .take(48 * 1024 * 1024)
        .read_to_string(&mut res)
        .map_err(err)?;
    let (_, data) = res.split_once("\r\n\r\n").ok_or("Incomplete response")?;
    let v: Value = serde_json::from_str(data).map_err(err)?;
    if let Some(msg) = v["error"].as_str() {
        return Err(msg.into());
    }
    Ok(v)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn private_by_default() {
        let live = Arc::new(Mutex::new(Session {
            active: true,
            ..Default::default()
        }));
        assert!(remote(&live, "create", json!({})).is_err());
        assert!(remote(&live, "share", json!({})).is_err());
        let mut p = Project {
            legacy: Some(json!({"secret":true})),
            ..Default::default()
        };
        p.studio.notes = "private".into();
        live.lock().unwrap().copy(p).unwrap();
        let v = remote(&live, "catalog", json!({"id":0})).unwrap();
        assert!(v["project"]["legacy"].is_null());
        assert_eq!(v["project"]["studio"]["notes"], "");
        live.lock().unwrap().suggest = true;
        let v = remote(&live, "propose", json!({"id":0,"prompt":"winter rain"})).unwrap();
        assert_eq!(v["id"], 1);
        assert_eq!(live.lock().unwrap().copies[1].studio.get("rain"), 48);
        assert!(remote(&live, "request_export", json!({"id":1,"target":"Unity"})).is_err());
        live.lock().unwrap().request = true;
        assert!(remote(&live, "request_export", json!({"id":1,"target":"../"})).is_err());
        remote(&live, "request_export", json!({"id":1,"target":"Unity"})).unwrap();
        assert!(remote(&live, "approve", json!({"ticket":0})).is_err());
        live.lock()
            .unwrap()
            .local("decline", &json!({"ticket":0}))
            .unwrap();
        assert_eq!(
            remote(&live, "status", json!({"ticket":0})).unwrap()["status"],
            "Declined"
        );
        live.lock().unwrap().active = false;
        assert!(remote(&live, "list", json!({})).is_err());
    }
}
#[cfg(test)]
#[test]
#[ignore = "Run after building with STUDIO set to the desktop binary"]
fn mcp_loopback() {
    use std::process::{Command, Stdio};
    let c = Connection::default();
    start(&c).unwrap();
    let live = c.0.lock().unwrap().clone();
    let cfg = {
        let mut s = live.lock().unwrap();
        s.suggest = true;
        s.request = true;
        s.config.clone()
    };
    let env = &cfg["mcpServers"]["tilekin"]["env"];
    let mut proc = Command::new(std::env::var("STUDIO").unwrap())
        .arg("mcp")
        .env("TILEKIN_PORT", env["TILEKIN_PORT"].as_str().unwrap())
        .env("TILEKIN_TOKEN", env["TILEKIN_TOKEN"].as_str().unwrap())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut input = proc.stdin.take().unwrap();
    for (i, (op, args)) in [
        ("create", json!({})),
        (
            "propose",
            json!({"id":0,"prompt":"Winter grass, 12 frames"}),
        ),
        ("list", json!({})),
        ("preview", json!({"id":1})),
        ("request_export", json!({"id":1,"target":"Unity"})),
        ("status", json!({"ticket":0})),
    ]
    .into_iter()
    .enumerate()
    {
        writeln!(input,"{}",json!({"id":i,"jsonrpc":"2.0","method":"tools/call","params":{"name":op,"arguments":args}})).unwrap();
    }
    drop(input);
    let out = proc.wait_with_output().unwrap();
    assert!(out.status.success());
    let results: Vec<Value> = String::from_utf8(out.stdout)
        .unwrap()
        .lines()
        .map(|l| serde_json::from_str(l).unwrap())
        .collect();
    assert_eq!(results.len(), 6);
    for row in &results {
        assert_ne!(row["result"]["isError"], true, "{row}")
    }
    assert_eq!(results[3]["result"]["content"][0]["type"], "image");
    let mut s = live.lock().unwrap();
    assert_eq!(s.copies[1].frames, 12);
    assert_eq!(s.tickets[0].2, "Pending");
    s.active = false;
}
