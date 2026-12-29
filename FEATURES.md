# Tilekin Studio 0.4.0 · permanent feature checklist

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
| Imported frame sequences | Horizontal or vertical strips | Two to sixteen square frames, resized to tile size. |
| Color stack | Grades, layer colors and palettes | Up to 32 adjustments. |
| Seasons | Simulation and StudioWorld | Four seasonal tints. Climate simulation and seasonal art swaps differ. |
| Day and night | Four phases, duration and cycling | Map tint, independent of the lighting texture export. |
| Interactive effects | Playtest trails and contact, Unity step effects | Map color feedback. Game-specific character logic stays with the game. |
| Polygon colliders | Vertex editor, presets, Playtest and Unity physics outlines | Tested in 6000.7 including editor restart. Other engines receive data. |
| Damage and repair | Staged hits, manual repairs, timed regrowth | Playtest and optional Unity scene component. |
| Platformer | Ledge, rise, wall, vines, underside, ladder and collision controls | Movement preview uses simplified physics. |
| Project conversion | Blueprint import, editable export, frozen pixel copy and Source.tilekin | Design files only. Arbitrary scenes, plugins, object references and every Unity-only property cannot round-trip. Unity sample map is 12 × 9. |
| Tutorials and examples | 42 individual lessons, 24 guided paths, five sample projects | Shared tasks are regrouped for Desktop. The full Unity example archive is separate. |
| Runtime integration | Ten engine exporters plus Universal, Unity importer and scene script | Engines differ in supported behavior. Native execution of every engine remains unverified. |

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

## Open verification

- [ ] Exercise native file pickers, drag installation and first launch on another Mac.
- [ ] Rebuild and test Windows and Linux installers for 0.4.0.
- [ ] Test the updated Sprite importer in Unity 6000.3 and test remaining adapters inside their editors.
- [ ] Check remaining parameter combinations, editor-only features and engine runtimes side by side. See ADVANCED.md for the tested subset.
- [ ] Run each complete guided path with a first-time user. Browser coverage includes all lesson destinations and one full guided sequence.
- [ ] Verify a hosted Codex request separately. The local REST and MCP tests do not contact a hosted service.
