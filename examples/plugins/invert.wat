(module
  (func (export "pixel") (param i32 i32 i32) (param $color i32) (result i32)
    (select (i32.const -1) (i32.xor (local.get $color) (i32.const 0xffffff))
      (i32.lt_s (local.get $color) (i32.const 0)))))
