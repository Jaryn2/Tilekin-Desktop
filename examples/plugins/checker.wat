(module
  (func (export "pixel") (param $x i32) (param $y i32) (param $size i32) (param $color i32) (result i32)
    (select (i32.const 0x49b790) (i32.const 0x193545)
      (i32.and (i32.shr_u (i32.xor (local.get $x) (local.get $y)) (i32.const 2)) (i32.const 1)))))
