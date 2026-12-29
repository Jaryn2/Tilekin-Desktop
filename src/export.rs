use crate::core::*;
use image::{
    codecs::gif::{GifEncoder, Repeat},
    imageops::{crop_imm, replace, resize, FilterType},
    Delay, Frame, RgbaImage,
};
use serde_json::{json, Value};
use std::{fmt::Write as Fmt, fs, io::Write, path::Path};
pub const TARGETS: [&str; 11] = [
    "Unity",
    "Godot",
    "GameMaker",
    "Unreal",
    "Defold",
    "Phaser",
    "Construct",
    "GDevelop",
    "RPGMaker",
    "Bevy",
    "Universal",
];
pub fn atomic(path: &Path, bytes: &[u8]) -> Res<()> {
    if path.is_symlink() {
        return Err("Use a direct file path.".into());
    }
    if path.is_file()
        && path.metadata().map_err(err)?.len() == bytes.len() as u64
        && fs::read(path).map_err(err)? == bytes
    {
        return Ok(());
    }
    let mut t =
        tempfile::NamedTempFile::new_in(path.parent().unwrap_or(Path::new("."))).map_err(err)?;
    t.write_all(bytes).map_err(err)?;
    t.as_file().sync_all().map_err(err)?;
    t.persist(path).map_err(err)?;
    Ok(())
}
fn godot(p: &Project) -> String {
    let n = p.size;
    let mut t=format!("[gd_resource type=\"TileSet\" load_steps=3 format=3]\n\n[ext_resource type=\"Texture2D\" path=\"GodotAtlas.png\" id=\"1_a\"]\n\n[sub_resource type=\"TileSetAtlasSource\" id=\"TileSetAtlasSource_a\"]\ntexture = ExtResource(\"1_a\")\ntexture_region_size = Vector2i({n}, {n})\n");
    let dirs = [
        "top_side",
        "top_right_corner",
        "right_side",
        "bottom_right_corner",
        "bottom_side",
        "bottom_left_corner",
        "left_side",
        "top_left_corner",
    ];
    let ms = masks();
    for i in 0..64 {
        let k = format!("{}:{}", i % 8, i / 8);
        if p.frames > 1 {
            writeln!(t,"{k}/animation_columns = 1\n{k}/animation_separation = Vector2i(0, 7)\n{k}/animation_speed = {}.0\n{k}/animation_mode = {}",p.fps,p.random as u8).unwrap();
            for f in 0..p.timeline().len() {
                writeln!(t, "{k}/animation_frame_{f}/duration = 1.0").unwrap()
            }
        }
        writeln!(t, "{k}/0 = 0").unwrap();
        if i < 56 && p.rules != 0 {
            let m = *ms.get(i).unwrap_or(&255);
            if p.rules == 4 && m & 170 != 0 && i < 46 {
                continue;
            }
            writeln!(t, "{k}/0/terrain_set = 0\n{k}/0/terrain = 0").unwrap();
            for (bit, d) in dirs.iter().enumerate() {
                if m & (1 << bit) != 0 && (p.rules == 8 || bit % 2 == 0) {
                    writeln!(t, "{k}/0/terrains_peering_bit/{d} = 0").unwrap()
                }
            }
        }
    }
    writeln!(t, "\n[resource]\ntile_size = Vector2i({n}, {n})").unwrap();
    if p.rules != 0 {
        writeln!(t,"terrain_set_0/mode = {}\nterrain_set_0/terrain_0/name = \"Ground\"\nterrain_set_0/terrain_0/color = Color(0.3,0.8,0.6,1)",if p.rules==4{2}else{0}).unwrap()
    }
    t.push_str("sources/0 = SubResource(\"TileSetAtlasSource_a\")\n");
    t
}
fn frame(a: &RgbaImage, f: u32) -> RgbaImage {
    crop_imm(a, 0, f * a.width(), a.width(), a.width()).to_image()
}
fn slot(a: &RgbaImage, k: u32) -> RgbaImage {
    let n = a.width() / 8;
    crop_imm(a, k % 8 * n, k / 8 * n, n, n).to_image()
}
fn repack(a: &RgbaImage, n: u32, w: u32, h: u32, count: u32) -> RgbaImage {
    let mut r = RgbaImage::new(w * n, h * n);
    for k in 0..count {
        let tile = resize(&slot(a, k), n, n, FilterType::Nearest);
        replace(
            &mut r,
            &tile,
            ((k + 1) % w * n) as i64,
            ((k + 1) / w * n) as i64,
        )
    }
    r
}
fn rpg(a: &RgbaImage, p: &Project, water: bool) -> RgbaImage {
    let mut r = RgbaImage::new(768, 576);
    let lut = table(8);
    for f in 0..if water { 3 } else { 1 } {
        for (x, y, m) in [
            (0, 0, 255),
            (1, 0, 85),
            (0, 1, 28),
            (1, 1, 112),
            (0, 2, 7),
            (1, 2, 193),
        ] {
            let tile = resize(
                &slot(a, 64 * (f % p.frames) + lut[m] as u32),
                48,
                48,
                FilterType::Nearest,
            );
            replace(&mut r, &tile, ((x + f * 2) * 48) as i64, y * 48);
        }
    }
    r
}
// The External Tilemap renderer advances horizontally from the first tile
// and uses only the number of Tiled animation entries. Bake holds and order.
fn gdevelop(a: &RgbaImage, map: &Value, seq: &[u32], fps: u32) -> (RgbaImage, Value) {
    let size = a.width() / 8;
    let count = seq.len() as u32;
    let mut sheet = RgbaImage::new(size * count, size * 64);
    let mut animated = map.clone();
    let set = &mut animated["tilesets"][0];
    set["name"] = json!("Animated");
    set["image"] = json!("Animated.png");
    set["imagewidth"] = json!(sheet.width());
    set["imageheight"] = json!(sheet.height());
    set["columns"] = json!(count);
    set["tilecount"] = json!(count * 64);
    let mut tiles = Vec::new();
    for k in 0..64 {
        let mut frames = Vec::new();
        for (x, f) in seq.iter().enumerate() {
            let tile = slot(a, k + f * 64);
            replace(
                &mut sheet,
                &tile,
                (x as u32 * size).into(),
                (k * size).into(),
            );
            frames.push(json!({"tileid":k * count + x as u32,"duration":(1000. / fps as f32).round() as u32}));
        }
        tiles.push(json!({"id":k*count,"animation":frames}));
    }
    set["tiles"] = json!(tiles);
    for gid in animated["layers"][0]["data"].as_array_mut().unwrap() {
        *gid = json!(1 + (gid.as_u64().unwrap() - 1) * u64::from(count));
    }
    (sheet, animated)
}
pub fn export(p: &Project, root: &Path, targets: &[String]) -> Res<()> {
    p.validate()?;
    if targets.is_empty() || targets.iter().any(|s| !TARGETS.contains(&s.as_str())) {
        return Err("Choose one or more supported destinations.".into());
    }
    if targets.iter().any(|t| t == "Godot") && p.timeline().len() * 8 * p.size as usize > 16384 {
        return Err("Godot animation would exceed 16,384 pixels. Shorten holds or the end pause, reduce tile size or deselect Godot.".into());
    }
    if root.is_symlink() {
        return Err("Choose a direct export folder instead of a linked destination.".into());
    }
    // Check the entire batch before updating existing assets.
    for target in targets {
        let path = root.join(target);
        if path.is_symlink()
            || (path.exists()
                && fs::read(path.join(".tilekin-export")).ok().as_deref() != Some(b"1"))
        {
            return Err(format!(
                "{} already exists outside Studio. Choose a fresh folder.",
                path.display()
            ));
        }
    }
    fs::create_dir_all(root).map_err(err)?;
    let a = p.render()?;
    let raw = png(&a);
    let ids = p.indices();
    let n = p.size;
    let seq = p.timeline();
    let timing = p.timing();
    let mut meta = json!({"junction":{"surfaces":p.studio.junction.surfaces.iter().map(|a|json!({"pixels":a})).collect::<Vec<_>>(),"pairs":p.studio.junction.pairs,"sides":p.studio.junction.sides,"fps":p.studio.junction.fps,"map":p.studio.junction.map},"version":1,"size":n,"ppu":p.studio.work.advanced["ppu"].as_u64().unwrap_or_default().min(4096),"frames":p.frames,"fps":p.fps,"seed":p.seed,"random":p.random,"spread":p.spread,"w":p.w,"h":p.h,"view":p.view,"ids":ids,"timeline":seq,"lookup":p.lookup(),"automatic":table(p.rules),"custom":p.studio.custom,"patch":p.studio.get("patch"),"offset":p.studio.get("offset"),"diagonal":p.studio.on("diagonal"),"separate":p.studio.on("separate"),"useHollow":p.studio.on("hollow"),"collision":p.studio.effects.get("collision").copied().unwrap_or(1),"shapes":p.studio.shapes,"physics":p.studio.effects,"footstep":p.studio.footstep,"rules":p.rules,"weights":p.studio.weights,"freeze":p.studio.on("freeze"),"only":p.studio.on("only"),"fixedFill":p.studio.on("fixed")||p.studio.work.advanced["randomFill"]==false,"vary":p.studio.work.advanced["randomFill"]!=false,"hollow":crate::studio::hollow_slots(),"masks":masks()});
    meta.as_object_mut()
        .unwrap()
        .extend(timing.as_object().unwrap().clone());
    let work = &p.studio.work;
    meta["polygon"] = json!(work.polygon.iter().flatten().copied().collect::<Vec<_>>());
    let s = &p.studio;
    meta["world"] = json!({"season":work.num("season",0,0,3),"phaseLight":work.num("phaseLight",0,0,3),"clock":work.flag("clock"),"seasons":work.flag("seasons"),"dayLength":work.num("dayLength",60,4,300),"contact":work.flag("contact"),"duration":work.num("duration",800,100,5000),"repairTime":work.flag("repairTime"),"regrow":work.num("regrow",4,1,60),"frozen":work.flag("frozen"),"footprints":s.on("footprints"),"ripples":s.on("ripples"),"damageStages":s.get("damageStages").clamp(1,8),"destructible":s.on("destructible"),"ladder":s.on("ladder"),"oneWay":s.on("oneWay"),"movement":*s.effects.get("movement").unwrap_or(&100)as f32/100.,"friction":*s.effects.get("friction").unwrap_or(&40)as f32/100.,"damage":s.get("damage"),"footstep":s.footstep});
    let world = &mut meta["world"];
    for (key, default, min, max) in [
        ("buildup", 0, 0, 100),
        ("windSpeed", 100, 0, 500),
        ("patchHue", 0, 0, 180),
        ("patchSat", 0, 0, 100),
        ("patchLight", 0, 0, 100),
        ("spacing", 2, 0, 32),
        ("chance", 20, 0, 100),
        ("propSize", 2, 1, 8),
    ] {
        world[key] = json!(work.num(key, default, min, max));
    }
    for key in ["spreadGrowth", "trace", "seasonArt", "propTop", "propFlip"] {
        world[key] = json!(work.flag(key));
    }
    for key in ["bend", "wind", "corruption", "growth", "snow"] {
        world[key] = json!(s.get(key));
    }
    world["stamp"] = json!(work.stamp);
    world["patch"] = json!(s.get("patch").max(1));
    world["stampSize"] = json!(p.size);
    if work.flag("seasonArt") && work.advanced.is_null() {
        world["seasonArt"] = json!(false);
    }
    meta["split"] = json!(work.flag("split"));
    let tiles:Vec<_>=(0..64u32).map(|k|json!({"id":k,"animation":seq.iter().map(|f|json!({"tileid":64*f+k,"duration":(1000./p.fps as f32).round() as u32})).collect::<Vec<_>>()})).collect();
    let map = json!({"version":"1.10","tiledversion":"1.10.2","type":"map","orientation":if p.view=="iso"{"isometric"}else{"orthogonal"},"renderorder":"right-down","infinite":false,"width":p.w,"height":p.h,"tilewidth":n,"tileheight":n,"nextobjectid":1,"nextlayerid":2,"layers":[{"id":1,"name":"Terrain","width":p.w,"height":p.h,"type":"tilelayer","opacity":1,"visible":true,"x":0,"y":0,"data":ids.iter().map(|v|v+1).collect::<Vec<_>>()}],"tilesets":[{"firstgid":1,"name":"Atlas","image":"Atlas.png","imagewidth":n*8,"imageheight":n*8*p.frames,"tilewidth":n,"tileheight":n,"margin":0,"spacing":0,"columns":8,"tilecount":64*p.frames,"tiles":tiles}]});
    for target in targets {
        let path = root.join(target);
        fs::create_dir_all(&path).map_err(err)?;
        let save = |file: &str, bytes: &[u8]| -> Res<()> {
            let file = path.join(file);
            let dir = file.parent().unwrap();
            if dir.is_symlink() {
                return Err("Cannot follow linked export folders.".into());
            }
            fs::create_dir_all(dir).map_err(err)?;
            atomic(&file, bytes)
        };
        save(".tilekin-export", b"1")?;
        save("Atlas.png", &raw)?;
        if work.flag("lighting") {
            for (j, name) in crate::maps::NAMES.iter().enumerate() {
                save(
                    &format!("Lighting/{name}.png"),
                    &png(&crate::maps::light(p, &a, j)),
                )?;
            }
            let mut mask = a.clone();
            for px in mask.pixels_mut() {
                *px = image::Rgba([px[3], px[3], px[3], 255]);
            }
            save("Lighting/Alpha.png", &png(&mask))?;
        }
        if work.flag("manifest") {
            save(
                "Settings.json",
                &serde_json::to_vec(&crate::work::blueprint(&crate::work::clean(p)))
                    .map_err(err)?,
            )?;
        }
        if p.studio.on("hollow") {
            save("Hollow.png", &png(&crate::studio::hollow(&a)))?;
        }
        if p.studio.junction.surfaces.len() >= 2 {
            save("Transitions.png", &png(&p.studio.junction.render(n, 0)))?;
        }
        save("Terrain.json", meta.to_string().as_bytes())?;
        save("Map.json", map.to_string().as_bytes())?;
        let note = match target.as_str() {
            "Unity" => {
                if work.flag("seasonArt") && !work.advanced.is_null() {
                    for slot in 1..16 {
                        let sheet = p.render_light(((slot / 4) + 1) % 4, slot % 4)?;
                        save(&format!("Seasons/Phase{slot:02}.png"), &png(&sheet))?;
                    }
                }
                save(
                    "StudioWorld.cs",
                    include_bytes!("../templates/StudioWorld.cs"),
                )?;
                save(
                    "Editor/StudioAutoImport.cs",
                    include_bytes!("../templates/StudioAutoImport.cs"),
                )?;
                save(
                    "StudioJunction.cs",
                    include_bytes!("../templates/StudioJunction.cs"),
                )?;
                save(
                    "StudioTerrain.cs",
                    include_bytes!("../templates/StudioTerrain.cs"),
                )?;
                save(
                    "Editor/StudioImport.cs",
                    include_bytes!("../templates/StudioImport.cs"),
                )?;
                "Copy the Unity folder under Assets. Install Unity 2D Tilemap and 2D Sprite first. Select Terrain.json and use Assets > Tilekin Desktop > Build palette from Terrain.json. The brush at (0,2) connects terrain automatically. Transition brushes sit two cells above it. When rules are enabled the third slot uses your ordered custom rules. Use Build standard static palette for an independent folder of built-in Unity Tiles without rules or animation. To append, select Terrain.json and a palette prefab in another folder, then Assets > Tilekin Desktop > Append to selected palette. For contact playback and time changes add StudioWorld to the Tilemap, assign Brush.asset and optionally a tracked Transform. Step, Hit and Repair accept tile coordinates. For live updates select Terrain.json and enable Automatically rebuild this export for this editor session. Keep only one copy of the scripts per project."
            }
            "Godot" => {
                let mut g = RgbaImage::new(8 * n, 8 * n * seq.len() as u32);
                for (j, f) in seq.iter().enumerate() {
                    replace(&mut g, &frame(&a, *f), 0, (j as u32 * 8 * n) as i64)
                }
                save("GodotAtlas.png", &png(&g))?;
                save("Terrain.tres", godot(p).as_bytes())?;
                save("Terrain.gd",b"extends TileMapLayer\nfunc _ready():\n    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST\n    var folder = get_script().resource_path.get_base_dir()\n    tile_set = load(folder.path_join('Terrain.tres'))\n    var data = JSON.parse_string(FileAccess.get_file_as_string(folder.path_join('Terrain.json')))\n    var w = int(data.w)\n    for i in range(data.ids.size()):\n        var k = int(data.ids[i])\n        set_cell(Vector2i(i % w,i / w),0,Vector2i(k % 8,k / 8))\n")?;
                "Copy the folder into Godot 4.3+ and assign Terrain.tres to a TileMapLayer. Attach Terrain.gd to preview the example map. Random starts use atlas animation mode. Speed variation needs a separate script."
            }
            "GameMaker" => {
                save(
                    "Tiles.png",
                    &png(&repack(&a, n, 8, p.frames * 8 + 1, p.frames * 64)),
                )?;
                save("Motion.gml", include_bytes!("../templates/motion.gml"))?;
                save(
                    "AutoTiles.csv",
                    format!(
                        "mask,index\n{}",
                        p.lookup()
                            .iter()
                            .enumerate()
                            .map(|(i, k)| format!("{i},{}", k + 1))
                            .collect::<Vec<_>>()
                            .join("\n")
                    )
                    .as_bytes(),
                )?;
                "Create a sprite and Tile Set from Tiles.png with the indicated grid. Index 0 is blank. AutoTiles.csv maps clockwise N to NW bitmasks to cells. Import Motion.gml and call it from Step."
            }
            "Unreal" => {
                save("Paper2D.png", &png(&frame(&a, 0)))?;
                let mut paper = map.clone();
                // Legacy Tiled readers expect a numeric version and an embedded tileset.
                paper["version"] = json!(1);
                let set = &mut paper["tilesets"][0];
                set.as_object_mut().unwrap().remove("tiles");
                set["name"] = json!("Paper2D");
                set["image"] = json!("Paper2D.png");
                set["imageheight"] = json!(n * 8);
                set["tilecount"] = json!(64);
                save("Paper2D.json", paper.to_string().as_bytes())?;
                save(
                    "Grid.csv",
                    ids.chunks(p.w)
                        .map(|row| {
                            row.iter()
                                .map(|i| i.to_string())
                                .collect::<Vec<_>>()
                                .join(",")
                        })
                        .collect::<Vec<_>>()
                        .join("\n")
                        .as_bytes(),
                )?;
                "Enable Paper 2D. Try importing Paper2D.json as a Tiled map with Paper2D.png beside it. If your editor lacks this importer, import Paper2D.png, apply Paper 2D texture settings, create a Tile Set and set tile width and height. Grid.csv gives zero-based row positions. Static sheet only. Animated cells require runtime code."
            }
            "Defold" => {
                save("terrain.tilesource",format!("image: \"/Atlas.png\"\ntile_width: {n}\ntile_height: {n}\ntile_margin: 0\ntile_spacing: 0\n").as_bytes())?;
                let mut m=String::from("tile_set: \"/terrain.tilesource\"\nlayers {\n id: \"ground\"\n z: 0.0\n is_visible: 1\n");
                for (i, k) in ids.iter().enumerate() {
                    writeln!(
                        m,
                        " cell {{ x: {} y: {} tile: {k} }}",
                        i % p.w,
                        p.h - 1 - i / p.w
                    )
                    .unwrap()
                }
                m.push_str("}\n");
                save("terrain.tilemap", m.as_bytes())?;
                let mut lua = format!("return {{w={},h={},", p.w, p.h);
                for key in ["ids", "speeds", "offsets", "pauses", "timeline"] {
                    write!(
                        lua,
                        "{}={},",
                        key,
                        meta[key].to_string().replace('[', "{").replace(']', "}")
                    )
                    .unwrap()
                }
                lua.push('}');
                save("terrain_data.lua", lua.as_bytes())?;
                save("motion.script", include_bytes!("../templates/motion.lua"))?;
                "Place the files at project root. Add terrain.tilemap to a game object as terrain and attach motion.script. Adjust absolute resource paths if moving files."
            }
            "Phaser" => {
                save("TerrainScene.js", include_bytes!("../templates/preview.js"))?;
                "Serve this folder as static files. Import the default scene class with Phaser available globally and register the scene. Cells animate independently."
            }
            "Construct" => {
                save("terrain.js", include_bytes!("../templates/construct.js"))?;
                "Create a Tilemap named Terrain with Atlas.png, resize to the sample map, add Terrain.json to Project Files and import terrain.js as a project script."
            }
            "GDevelop" => {
                let mut flat = map.clone();
                flat["tilesets"][0].as_object_mut().unwrap().remove("tiles");
                save("Static.json", flat.to_string().as_bytes())?;
                // Avoid oversized GPU textures. Rewrite both companion files even on
                // fallback so re-export cannot leave an older animation in the folder.
                let fits = seq.len() * n as usize <= 8192;
                let (sheet, animated) = gdevelop(&a, &map, if fits { &seq } else { &[0] }, p.fps);
                save("Animated.png", &png(&sheet))?;
                save("Animated.json", animated.to_string().as_bytes())?;
                if !fits {
                    "Use Static.json with Atlas.png. The horizontal animation would exceed 8192 pixels, so Animated.json and Animated.png contain frame zero only. Shorten holds or reduce tile size to export motion."
                } else {
                    "Add an External Tilemap. Pick Animated.json and Animated.png together. Set the animation FPS to the value above and speed scale to 1. This plays the shared timeline, including holds, without per-cell variation. For a still map pick Static.json and Atlas.png. Leave the external tileset JSON empty in both cases."
                }
            }
            "RPGMaker" => {
                // B uses two vertical banks of 8 x 16. ID 8 starts the next row.
                let mut b = RgbaImage::new(768, 768);
                replace(&mut b, &repack(&a, 48, 8, 9, 64), 0, 0);
                save("Terrain_B.png", &png(&b))?;
                let mut normal = RgbaImage::new(384, 768);
                replace(
                    &mut normal,
                    &resize(&frame(&a, 0), 384, 384, FilterType::Nearest),
                    0,
                    0,
                );
                save("Terrain_A5.png", &png(&normal))?;
                save("Terrain_A1.png", &png(&rpg(&a, p, true)))?;
                save("Terrain_A2.png", &png(&rpg(&a, p, false)))?;
                "Use img/tilesets in a 48 px MZ project. B reserves ID 0. IDs 1 through 64 run down the left bank in rows of eight. A5 is normal terrain. A1 and A2 fill the first autotile slot using approximate quadrant remapping. A1 samples three frames. Verify seams in MZ."
            }
            "Bevy" => {
                save("assets/Atlas.png", &raw)?;
                save("src/main.rs", include_bytes!("../templates/bevy.rs"))?;
                save("Cargo.toml",b"[package]\nname='tilekin-demo'\nversion='0.1.0'\nedition='2021'\n[dependencies]\nbevy='0.16.1'\nserde={version='1',features=['derive']}\nserde_json='1'\n")?;
                "Run cargo run in this directory with the Bevy platform dependencies installed. This sample uses a rectangular grid."
            }
            _ => {
                save("Map.tmj", map.to_string().as_bytes())?;
                save("Tiles.aseprite", &crate::ase::encode(p, &a))?;
                let mut gif = vec![];
                {
                    let mut g = GifEncoder::new(&mut gif);
                    g.set_repeat(Repeat::Infinite).map_err(err)?;
                    for f in &seq {
                        g.encode_frame(Frame::from_parts(
                            frame(&a, *f),
                            0,
                            0,
                            Delay::from_numer_denom_ms(1000, p.fps),
                        ))
                        .map_err(err)?
                    }
                }
                save("Atlas.gif", &gif)?;
                for k in 0..64 * p.frames {
                    save(
                        &format!("Tiles/Tile-{:02}-{}.png", k % 64, k / 64),
                        &png(&slot(&a, k)),
                    )?
                }
                "Open Map.tmj with Tiled. Tiles.aseprite contains one editable atlas layer. Loose sprites are numbered by cell and frame."
            }
        };
        if target == "Unity" {
            use std::hash::{Hash, Hasher};
            let mut marker = std::collections::hash_map::DefaultHasher::new();
            raw.hash(&mut marker);
            meta.to_string().hash(&mut marker);
            save(
                "StudioSync.json",
                json!({"revision":marker.finish().to_string()})
                    .to_string()
                    .as_bytes(),
            )?;
        }
        save("README.txt",format!("Tilekin Studio / {target}\n{}\n{n} px tiles, {} frames, {} fps, {} by {} map.\n\n{note}\n\nAtlas.png uses 8 columns by 8 rows per frame. Terrain.json contains row-major zero-based IDs. Add 64 per animation frame. For isometric artwork check grid transforms in your engine. Keep edits outside generated files.",p.name,p.frames,p.fps,p.w,p.h).as_bytes())?;
    }
    Ok(())
}

pub fn tile_gif(p: &Project, k: u32) -> Res<Vec<u8>> {
    let mut b = vec![];
    let a = p.render()?;
    let n = p.size;
    {
        let mut g = GifEncoder::new(&mut b);
        g.set_repeat(Repeat::Infinite).map_err(err)?;
        for f in p.timeline() {
            let img = crop_imm(&a, k % 8 * n, (f * 8 + k / 8) * n, n, n).to_image();
            g.encode_frame(Frame::from_parts(
                img,
                0,
                0,
                Delay::from_numer_denom_ms(1000, p.fps),
            ))
            .map_err(err)?
        }
    }
    Ok(b)
}
