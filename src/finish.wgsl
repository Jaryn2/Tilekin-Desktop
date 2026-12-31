struct Controls { lift:i32, contrast:i32, steps:i32, mono:i32 }
@group(0) @binding(0) var<storage,read> src: array<u32>;
@group(0) @binding(1) var<storage,read_write> dst: array<u32>;
@group(0) @binding(2) var<uniform> params: Controls;
fn grade(c:i32, l:i32) -> u32 {
    let v=(c*(100-params.mono)+l*params.mono)/100;
    let t=clamp((v-128)*params.contrast/100+128+params.lift,0,255);
    return u32(((t*params.steps+127)/255*255+params.steps/2)/params.steps);
}
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) pos:vec3<u32>) {
    let i=pos.x;
    if(i>=arrayLength(&src)){return;}
    let p=src[i];
    if(p>>24u==0u){dst[i]=p;return;}
    let r=i32(p&255u); let g=i32((p>>8u)&255u); let b=i32((p>>16u)&255u);
    let l=(r*54+g*183+b*19)/256;
    dst[i]=(p&0xff000000u)|grade(r,l)|(grade(g,l)<<8u)|(grade(b,l)<<16u);
}
