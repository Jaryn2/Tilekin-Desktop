use crate::core::Project;
use image::RgbaImage;
fn word(a: &mut Vec<u8>, x: u16) {
    a.extend(x.to_le_bytes())
}
fn long(a: &mut Vec<u8>, x: u32) {
    a.extend(x.to_le_bytes())
}
fn chunk(b: &mut Vec<u8>, id: u16, data: Vec<u8>) {
    long(b, (data.len() + 6) as u32);
    word(b, id);
    b.extend(data)
}
pub fn encode(p: &Project, a: &RgbaImage) -> Vec<u8> {
    let mut out = Vec::new();
    let n = (p.size * 8) as u16;
    let time = (1000. / p.fps as f32).round() as u16;
    long(&mut out, 0);
    for x in [0xa5e0, p.timeline().len() as u16, n, n, 32] {
        word(&mut out, x)
    }
    long(&mut out, 1);
    word(&mut out, time);
    out.resize(128, 0);
    out[34] = 1;
    out[35] = 1;
    for (i, f) in p.timeline().into_iter().enumerate() {
        let mut frame = Vec::new();
        let count = if i == 0 { 2 } else { 1 };
        for x in [0xf1fa, count, time, 0] {
            word(&mut frame, x)
        }
        long(&mut frame, count as u32);
        if i == 0 {
            let mut l = vec![];
            for x in [1, 0, 0, 0, 0, 0] {
                word(&mut l, x)
            }
            l.extend([255, 0, 0, 0, 5, 0]);
            l.extend(b"Tiles");
            chunk(&mut frame, 0x2004, l)
        }
        let mut cel = vec![0; 16];
        cel[6] = 255;
        word(&mut cel, n);
        word(&mut cel, n);
        let len = (n as usize).pow(2) * 4;
        let start = f as usize * len;
        cel.extend(&a.as_raw()[start..start + len]);
        chunk(&mut frame, 0x2005, cel);
        long(&mut out, (frame.len() + 4) as u32);
        out.extend(frame);
    }
    let size = (out.len() as u32).to_le_bytes();
    out[..4].copy_from_slice(&size);
    out
}
