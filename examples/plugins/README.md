# Write a Tilekin pixel plugin

Open **Tools → Plugins** and pick Checker, Invert or Red channel. Choose an input tile from frame one. Run the module, inspect its output, then choose whether to use the result. The editor can also load a local WebAssembly text file or binary. Opening a project never executes a module.

| Example | What it illustrates |
| --- | --- |
| [identity.wasm](identity.wasm) | Pass through the input unchanged with a binary module |
| [checker.wat](checker.wat) | Generate a tile from coordinates |
| [invert.wat](invert.wat) | Change the incoming color while preserving transparency |
| [red.wat](red.wat) | Write one byte per pixel to a raw file |

## ABI for the 0.6 preview

Export a function named `pixel` or `byte`. The host chooses `byte` if both are present. Both signatures are `(x: i32, y: i32, size: i32, rgba: i32) -> i32`. Calls visit each row from left to right starting at the upper left. The fourth argument is packed RGB in the low 24 bits, with −1 meaning transparent. Supported side lengths are 8, 16, 24, 32, 48 and 64.

Return −1 or an integer from 0 through 16777215 for a pixel. A byte exporter must return 0 through 255. The saved binary has no header. This example outputs a red diagonal.

```wat
(module
  (func (export "pixel") (param $x i32) (param $y i32) (param i32 i32) (result i32)
    i32.const 16711680
    i32.const -1
    local.get $x
    local.get $y
    i32.eq
    select))
```

The host uses a fresh Wasmi instance for each run. It accepts up to 64 KiB of module data and no host imports. Limits include one linear memory up to 1 MiB, one table up to 4,096 entries and two million execution fuel units across all pixels. Fuel measures execution, excluding file parsing and compilation. Use trusted modules. An error discards the result. The plugin has no file picker or network API.
