# Tilekin Studio 0.6 · permanent feature checklist

The [0.6 engineering checklist](ENGINEERING-PLAN.md) covers the 200 additional criteria. See the [verification notes](docs/engineering/README.md) for this preview. The earlier validation records below apply to their original builds.

This inventory belongs to Desktop. A checked item means the feature has an implementation. Tests are listed by area. A check does not certify every combination, macOS dialog or target engine. Run python3 scripts/checklist.py --check after making changes. Update the inventory in ui/features.json and the evidence in scripts/checklist.py, then regenerate this file.

## Classic and Advanced

- [x] The same project, map, palette, history and artwork remain available across modes.
- [x] Both pages show the starting sets, map and sheet, tile size, game type, rules and export controls.
- [x] Classic has 24 surface materials, eight edge treatments, 12 accents and 24 bases. Each channel has six editable color stops.
- [x] Hue, saturation, darkness, all-layer color, accent frequency, roughness, edge width, seed, animation timing and collision controls are on the editor pages.
- [x] Advanced includes Layers, Color, Style, Motion, Pixels, Build and Setup. The layer editor adds locking, random material choice, masking and additional composited layers.

- [x] Advanced generates the 104 starting sets and 962 biome kit designs from editable parts. See tests/advanced.py and [Advanced coverage](ADVANCED.md).
- [x] Type-specific drawing controls, palette transfer, single-tile edges, component reuse, motion effects, view and lighting previews, terrain relief and per-setting roll protection are in ui/advanced.tsx.
- [x] Sample Willow Inlet and tests/roundtrip.py exercise transfer and reimport. See tests/settings.py for the exact paired rendering assertions.

The Rust test classic_reference_pixels compares the generated pixels against all 12 Classic reference sheets. classic_editable_roundtrip checks edited presets through Unity design JSON and back. tests/ui.mjs checks switching while editing, material choices, color stops and all seven Advanced tabs.

## Unity comparison · 15 areas

| Area | Desktop implementation | Scope and remaining differences |
|---|---|---|
| Procedural terrain | Rust Classic generator, 12 recipes, 26 procedural biomes, 37 kit designs each | All 1,066 Advanced reference sheets match at 16 px. Older projects retain their baked base until conversion. |
| Layer controls | Material library, masks, transforms, blends, travel, order and locks | Twelve Advanced part types use the native renderer. Additional Workshop layers use the Desktop compositor. |
| Motion masks | Freeze pixels at frame one in Motion | Applied to generated tiles. Hand edits take priority. |
| Contact animation | Motion, Playtest and StudioWorld | Assign the actor or call Step in Unity. |
| Imported frame sequences | PNG strips or tile-size grids | Two to sixteen square frames, resized to tile size. |
| Color stack | Grades, layer colors and palettes | Up to 32 adjustments. |
| Seasons | Simulation and StudioWorld | Four seasons and four lighting phases with optional rendered atlas swaps. Unity and Playtest climate effects are approximations. |
| Day and night | Four phases, duration and cycling | Tint fallback or phase artwork. Lighting and alpha maps can export separately. |
| Interactive effects | Playtest trails and contact, Unity step effects | Map color feedback. Game-specific character logic stays with the game. |
| Polygon colliders | Vertex editor, alpha tracing, presets, Playtest and Unity physics outlines | Tested in 6000.7 including editor restart. Other engines receive data. |
| Damage and repair | Staged hits, manual repairs, timed regrowth | Playtest and optional Unity scene component. |
| Platformer | Five ledge profiles, rise, wall, vines, underside, ladder and collision controls | Movement preview uses simplified physics. |
| Project conversion | Blueprint import, editable export, frozen pixel copy and Source.tilekin | Design files only. Arbitrary scenes, plugins, object references and every Unity-only property cannot round-trip. Unity sample map is 12 × 9. |
| Tutorials and examples | 42 individual lessons, 24 guided paths, six Desktop projects, two Unity designs and seven style files | Shared tasks are regrouped for Desktop. First Terrain includes the Unity designs and styles. |
| Runtime integration | Ten engine exporters plus Universal, Unity importer and scene script | Engines differ in supported behavior. Native execution of every engine remains unverified. |

## Desktop 0.5 additions

- [x] Editable 104-starter and selected collection batches, with PNG comparison after reopening. See tests/transfer.py.
- [x] Full Desktop canvas, terrain overrides, layers, keyframes, locks and timing in Advanced design JSON. Unity reads the supported subset.
- [x] Animated tile percentage, source grid, compact and hollow sheet reimport, frame copying and component grid import. See tests/scenes.mjs.
- [x] Seasonal art, snow buildup, growth, patch colors, prop placement, sway and bend in the map or Playtest and generated scene component.
- [x] Optional three-layer Unity map, lighting PNGs, alpha mask, settings JSON and opaque-pixel outlines. See tests/ClimateTest.cs and tests/transfer.py.
- [x] Seven style renders and two Unity design previews. See tests/samples.py.
- [x] All 24 guided paths traversed through 77 highlighted steps. See tests/scenes.mjs. This checks navigation and completion.
- [x] Five platform profiles, search by alias, keyboard navigation and pinned sample previews.

## Workshop controls

The 44 rows below are derived from ui/studio.ts. The browser test moves each control and checks the saved draft. The rendering and export test compares 32 paired rendered examples, four fill maps and eight runtime metadata pairs. It also compares the rendered examples with the thumbnails shipped in Desktop. Runtime metadata checks do not simulate a complete game.



- [x] Rise % · pixels at -100 and 60
- [x] Ledge thickness · pixels at 0 and 6
- [x] Hanging roots · pixels at 0 and 100
- [x] Brick joints · pixels at 0 and 1
- [x] Round ends · pixels at 0 and 1
- [x] Ladder · pixels at 0 and 1
- [x] Rung spacing · pixels at 2 and 8
- [x] Floating island · pixels at 0 and 1
- [x] Overhang · pixels at 0 and 3
- [x] Underside · pixels at 0 and 3
- [x] Wall width · pixels at 0 and 3
- [x] Hanging vines · pixels at 0 and 100
- [x] Detail depth · pixels at 1 and 32
- [x] Highlights · pixels at 0 and 100
- [x] Cracks · pixels at 0 and 100
- [x] Pixel blocks · pixels at 1 and 4
- [x] Warmth · pixels at -100 and 100
- [x] Channel levels · pixels at 0 and 3
- [x] Replace ink · pixels at 0 and 1
- [x] Tolerance · pixels at 0 and 100
- [x] Patch size · placement at 1 and 4
- [x] Seed offset · placement at 0 and 999
- [x] Separate repeats · placement at 0 and 1
- [x] Diagonal patches · placement at 0 and 1
- [x] Border width · pixels at 0 and 6
- [x] Strength · pixels at 0 and 100
- [x] Snow · pixels at 0 and 100
- [x] Rain · pixels at 0 and 100
- [x] Wet stone · pixels at 0 and 100
- [x] Moss · pixels at 0 and 100
- [x] Glow · pixels at 0 and 100
- [x] Fireflies · pixels at 0 and 100
- [x] Wind · pixels at -100 and 100
- [x] Growth · pixels at 0 and 100
- [x] Corruption · pixels at 0 and 100
- [x] Particle density · pixels at 0 and 100
- [x] Footprints · scene metadata at 0 and 1
- [x] Ripples · scene metadata at 0 and 1
- [x] Move speed % · scene metadata at 20 and 300
- [x] Friction · scene metadata at 0 and 100
- [x] One-way platforms · scene metadata at 0 and 1
- [x] Destructible · scene metadata at 0 and 1
- [x] Hits to break · scene metadata at 1 and 8
- [x] Damage · scene metadata at 0 and 100

## Ten groups of ten

### World

Change the seed and sea level, then copy a region. The main map reduces the terrain classes to land and water. Region.json retains all ten. Roads are a grid interrupted by water.

See `src/world.rs` and `tests/features.py`.

- [x] W01 · Seeded terrain
- [x] W02 · Continents and islands
- [x] W03 · Ocean level
- [x] W04 · Biome regions
- [x] W05 · Mountain threshold
- [x] W06 · River channels
- [x] W07 · Connected road network
- [x] W08 · Village sites
- [x] W09 · Terrain statistics
- [x] W10 · Use region as main map

### Reference

Sample a high-contrast PNG. Move the crop, apply just the palette, undo, then match the surface. Matching estimates style from pixel statistics.

See `ui/resources.tsx` and `tests/features.py`.

- [x] R01 · Local image import
- [x] R02 · Region sampling
- [x] R03 · Ignore transparent pixels
- [x] R04 · Dominant color extraction
- [x] R05 · Palette size control
- [x] R06 · Brightness ordering
- [x] R07 · Contrast measurement
- [x] R08 · Edge density analysis
- [x] R09 · Match surface and ground
- [x] R10 · Apply pixel style

### Live sync

Choose an export first. Try rapid edits and a failed refresh. Enable the opt-in Unity menu item for this session and change fps. Only Unity has a dedicated rebuild hook.

See `ui/sync.tsx` and `tests/SyncTest.cs`.

- [x] S01 · Explicit destination
- [x] S02 · Target selection
- [x] S03 · Manual refresh
- [x] S04 · Debounced refresh
- [x] S05 · Pause and resume
- [x] S06 · One writer per session
- [x] S07 · Coalesce rapid edits
- [x] S08 · Skip unchanged files
- [x] S09 · Error recovery
- [x] S10 · Unity auto rebuild

### Buildings

Change roof and floor count. Check PNG dimensions against tile size and inspect transparent corners. These are standalone facade sprites.

See `src/world.rs` and `tests/features.py`.

- [x] B01 · Seeded facade
- [x] B02 · Width in tiles
- [x] B03 · Floor count
- [x] B04 · Roof profile
- [x] B05 · Roof color
- [x] B06 · Wall material
- [x] B07 · Window spacing
- [x] B08 · Lit windows
- [x] B09 · Door position
- [x] B10 · Transparent building PNG

### Motion

Import a strip of square frames, set two keys and freeze a pixel. Compare frames and test contact in Playtest. Particles are rendered into the sheet.

See `ui/craft.tsx` and `src/work.rs`.

- [x] M01 · Keyframe tracks
- [x] M02 · Linear interpolation
- [x] M03 · Hold interpolation
- [x] M04 · Smooth interpolation
- [x] M05 · Pixel motion masks
- [x] M06 · Source strip import
- [x] M07 · Contact playback
- [x] M08 · Particle emitter
- [x] M09 · Wind drift
- [x] M10 · Frame preview

### Exchange

Import Lantern Marsh.tilepack. Favorite it, search by author, review it, apply it and undo. Remove the local copy and check the original file. No account or network service is required.

See `src/delivery.rs` and `tests/ui.mjs`.

- [x] E01 · Install local pack
- [x] E02 · Artwork thumbnails
- [x] E03 · Author credit
- [x] E04 · Tag filtering
- [x] E05 · Text search
- [x] E06 · Favorite packs
- [x] E07 · Sort library
- [x] E08 · Preview before applying
- [x] E09 · Remove installed pack
- [x] E10 · Share clean copy

### Canvas

Pan across the origin, paint, bookmark, undo a stroke and export. The canvas supports coordinates up to ±16 million, 100,000 manual cells and 64 bookmarks.

See `ui/work.tsx` and `src/world.rs`.

- [x] C01 · Sparse coordinate space
- [x] C02 · Drag to pan
- [x] C03 · Zoom control
- [x] C04 · Paint terrain
- [x] C05 · Erase override
- [x] C06 · Brush radius
- [x] C07 · Coordinate jump
- [x] C08 · Named bookmarks
- [x] C09 · Undo strokes
- [x] C10 · Export current region

### Lighting

Check all four maps and the rotating light on fill 46. Exported maps cover every frame. Heights and normals are inferred from tile brightness.

See `src/maps.rs` and `tests/features.py`.

- [x] L01 · Height map
- [x] L02 · Normal map
- [x] L03 · Emission map
- [x] L04 · Ambient occlusion
- [x] L05 · Height contrast
- [x] L06 · Normal strength
- [x] L07 · Invert green channel
- [x] L08 · Emission cutoff
- [x] L09 · Moving light preview
- [x] L10 · Tile-local sampling

### Pack builder

Read the manifest, verify file sizes and compare the editable pack against the rendered atlas. The share omits notes, bookmarks and original Unity JSON. Review your map and credits before sharing.

See `src/delivery.rs` and `tests/features.py`.

- [x] P01 · Pack name
- [x] P02 · Author metadata
- [x] P03 · Version metadata
- [x] P04 · License notes
- [x] P05 · Search tags
- [x] P06 · Contact sheet
- [x] P07 · Include editable copy
- [x] P08 · Include lighting maps
- [x] P09 · Export manifest
- [x] P10 · Private data removal

### Variations

Open Batch variations. Compare repeated seeds, set range limits and locks, apply a look and inspect the exported PNG and editable project pairs.

See `src/maps.rs` and `tests/features.py`.

- [x] V01 · Deterministic batch seed
- [x] V02 · Batch size
- [x] V03 · Hue range
- [x] V04 · Lightness range
- [x] V05 · Texture range
- [x] V06 · Keep color palette
- [x] V07 · Lock seed
- [x] V08 · Contact sheet grid
- [x] V09 · Apply selected variation
- [x] V10 · Export batch

## Verification record for Desktop 0.5

| Area | Exercised |
|---|---|
| Project and rendering | 26 Rust tests, format and Clippy. All 1,066 reference comparisons, 90 paired Advanced probes, 717 catalog layer choices and 42 motion variants. |
| User interface | Chrome with compiled Rust commands and simulated native pickers. All seven Advanced sections, 44 Workshop control changes and stored values, 42 lesson destinations and 77 guided steps. |
| Automation | Local REST, standard input MCP and separate MCP loopback checks. A separate signed-in Codex request on a synthetic map passed. |
| Unity 6000.7.1f1 | Disposable editor projects. Two JSON forms of Willow Inlet, palette rebuilds, animation, junctions, static tiles, rule brush, palette append, auto sync, polygon persistence after restart, tracing, break and repair, 16 seasonal phases and a three-layer map. |
| Unity 6000.3 | The live 6000.3.31f1 editor passed palette, rule, animation, transition, collider, sync, repair and season checks. See tests/unity_matrix.py. |
| Runtime playback | Godot 4.4.1 headless import, Phaser 3.90 scene, Defold 1.14.2 live tile readback, Bevy 0.16.1 headless Update system and GDevelop 5.7.290 WebGL map frames. |
| Compatibility probes | RPG Maker MV CoreScript canvas rendering, Tiled 1.12.2 rasterization of the Unreal map at six sizes, GameMaker GML syntax and masks, Construct simulated playback. See [engine checks](tests/engines/README.md). |
| Apple Silicon | [Clean macOS 26 runner](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52617862564) verified the v0.5.0 download, install, launch, window, files, APIs, sample projects, round trips and Workshop. The local Save panel check stopped at Cancel. |

## Release verification

- [x] All eight [0.5.1 downloads](https://github.com/Jaryn2/Tilekin-Desktop/releases/tag/v0.5.1) matched the staged files. The Mac disk image passed local install, launch and export checks. [Hosted Mac follow-up](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52626185802).
- [x] Verify the 0.5.0 Apple Silicon DMG on a clean runner, including a visible window and installed binary tests.
- [ ] Complete native picker workflows on all platforms and drag installation on another Mac.
- [x] The v0.5.1 packages for Windows x64, Ubuntu 24.04 and Fedora 45 installed, launched, passed renderer and API checks and uninstalled. See [the verification report](VERIFICATION.md).
- [x] Run the updated importer in Unity 6000.3.31f1 and 6000.7.1f1.
- [x] Check the remaining adapters with the available runtimes, Tiled, file parsers and controlled playback tests. See [test scope](VERIFICATION.md#desktop-export-checks-after-050).
- [ ] Import and paint in the full GameMaker, Unreal, GDevelop, Construct and RPG Maker MZ editors.
- [ ] Check remaining parameter combinations, editor-only features and engine runtimes side by side. See ADVANCED.md for the tested subset.
- [ ] Run each complete guided path with a first-time user. Browser coverage includes 42 destinations and every path. Usability with a new user still needs observation.
- [x] Hosted Codex returned three frames at eight fps on Frostfall and preserved the synthetic map.
