// Modules are explicit, local operations. Opening a project never executes one.
use crate::core::*;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde_json::{json, Value};
use wasmi::{Config, Engine, Linker, Module, Store, StoreLimitsBuilder};

pub fn run(a: &Value) -> Res<Value> {
    let encoded = a["module"]
        .as_str()
        .filter(|s| s.len() <= 90000)
        .ok_or("Use a local module under 64 KiB.")?;
    let bytes = STANDARD.decode(encoded).map_err(err)?;
    if bytes.len() > 65536 {
        return Err("Module exceeds 64 KiB.".into());
    }
    let n = a["size"]
        .as_i64()
        .filter(|n| [8, 16, 24, 32, 48, 64].contains(n))
        .ok_or("Invalid tile size.")? as i32;
    let input: Vec<i32> = serde_json::from_value(a["pixels"].clone()).map_err(err)?;
    if input.len() != (n * n) as usize || input.iter().any(|c| !(-1..=0xffffff).contains(c)) {
        return Err("Invalid source pixels.".into());
    }
    let mut config = Config::default();
    config.consume_fuel(true);
    let engine = Engine::new(&config);
    let module = Module::new(&engine, &bytes[..]).map_err(err)?;
    if module.imports().count() != 0 {
        return Err("Use a standalone module without imports.".into());
    }
    let mut store = Store::new(
        &engine,
        StoreLimitsBuilder::new()
            .memory_size(1024 * 1024)
            .table_elements(4096)
            .memories(1)
            .tables(1)
            .instances(1)
            .build(),
    );
    store.limiter(|s| s);
    store.set_fuel(2000000).map_err(err)?;
    let instance = Linker::new(&engine)
        .instantiate(&mut store, &module)
        .map_err(err)?
        .start(&mut store)
        .map_err(err)?;
    let export = instance.get_func(&mut store, "byte").is_some();
    let f = instance
        .get_typed_func::<(i32, i32, i32, i32), i32>(
            &mut store,
            if export { "byte" } else { "pixel" },
        )
        .map_err(err)?;
    let mut out = Vec::with_capacity(input.len());
    for (i, c) in input.iter().enumerate() {
        let v = f
            .call(&mut store, (i as i32 % n, i as i32 / n, n, *c))
            .map_err(err)?;
        if !(if export { 0..=255 } else { -1..=0xffffff }).contains(&v) {
            return Err(format!("Invalid output at pixel {i}."));
        }
        out.push(v);
    }
    Ok(json!({"bytes":export,"pixels":out,"fuel":2000000-store.get_fuel().map_err(err)?}))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn execute(src: &str) -> Res<Value> {
        run(&json!({"size":8,"module":STANDARD.encode(src),"pixels":vec![0x120034;64]}))
    }
    #[test]
    fn examples() {
        assert_eq!(
            execute(include_str!("../examples/plugins/invert.wat")).unwrap()["pixels"][0],
            0xedffcb
        );
        assert_eq!(
            execute(include_str!("../examples/plugins/red.wat")).unwrap()["pixels"][0],
            18
        );
        assert!(execute(include_str!("../examples/plugins/checker.wat")).is_ok());
    }
    #[test]
    fn boundaries() {
        for src in [
            r#"(module (import "fs" "read" (func)))"#,
            r#"(module (memory 17) (func (export "pixel") (param i32 i32 i32 i32)(result i32) i32.const 1))"#,
            r#"(module (func (export "pixel") (param i32 i32 i32 i32)(result i32) (loop br 0) unreachable))"#,
        ] {
            assert!(execute(src).is_err());
        }
    }
}
