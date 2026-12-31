(module
  (func (export "byte") (param i32 i32 i32) (param $color i32) (result i32)
    (select (i32.const 0) (i32.shr_u (local.get $color) (i32.const 16))
      (i32.lt_s (local.get $color) (i32.const 0)))))
