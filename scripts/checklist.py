"""Sync the permanent Desktop checklist with the labels shown in Workshop."""
import json, re
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
groups = json.loads((root/'ui/features.json').read_text(encoding='utf-8'))
checks = {
    'World': ('W','src/world.rs', 'tests/features.py', 'Change the seed and sea level, then copy a region. The main map reduces the terrain classes to land and water. Region.json retains all ten. Roads are a grid interrupted by water.'),
    'Reference': ('R','ui/resources.tsx','tests/features.py', 'Sample a high-contrast PNG. Move the crop, apply just the palette, undo, then match the surface. Matching estimates style from pixel statistics.'),
    'Live sync': ('S','ui/sync.tsx','tests/SyncTest.cs', 'Choose an export first. Try rapid edits and a failed refresh. Enable the opt-in Unity menu item for this session and change fps. Only Unity has a dedicated rebuild hook.'),
    'Buildings': ('B','src/world.rs','tests/features.py','Change roof and floor count. Check PNG dimensions against tile size and inspect transparent corners. These are standalone facade sprites.'),
    'Motion': ('M','ui/craft.tsx','src/work.rs','Import a strip of square frames, set two keys and freeze a pixel. Compare frames and test contact in Playtest. Particles are rendered into the sheet.'),
    'Exchange': ('E','src/delivery.rs','tests/ui.mjs','Import Lantern Marsh.tilepack. Favorite it, search by author, review it, apply it and undo. Remove the local copy and check the original file. No account or network service is required.'),
    'Canvas': ('C','ui/work.tsx','src/world.rs','Pan across the origin, paint, bookmark, undo a stroke and export. The canvas supports coordinates up to ±16 million, 100,000 manual cells and 64 bookmarks.'),
    'Lighting': ('L','src/maps.rs','tests/features.py','Check all four maps and the rotating light on fill 46. Exported maps cover every frame. Heights and normals are inferred from tile brightness.'),
    'Pack builder': ('P','src/delivery.rs','tests/features.py','Read the manifest, verify file sizes and compare the editable pack against the rendered atlas. The share omits notes, bookmarks and original Unity JSON. Review your map and credits before sharing.'),
    'Variations': ('V','src/maps.rs','tests/features.py','Open Batch variations. Compare repeated seeds, set range limits and locks, apply a look and inspect the exported PNG and editable project pairs.')
}
if set(groups)!=set(checks) or len(groups)!=10 or any(len(g)!=10 for g in groups.values()):
    sys.exit("Expected ten groups of ten features")
if len({item.casefold().strip() for g in groups.values() for item in g if item.strip()})!=100:
    sys.exit("Expected 100 distinct labels")
intro="""# Tilekin Studio 0.6 · permanent feature checklist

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



"""
for file in ['tests/scenes.mjs','tests/samples.py','tests/transfer.py','tests/ClimateTest.cs','tests/workshop.py','ui/examples.png']:
    if not (root/file).is_file():
        sys.exit('Missing evidence '+file)
source=(root/'ui/studio.ts').read_text().split('export const settings:')[1].split('};')[0]
fields=re.findall(r'\[\s*"(\w+)",\s*"([^"]+)",\s*(-?\d+),\s*(\d+),',source)
examples=json.loads((root/'ui/examples.json').read_text())
if len(fields)!=44 or set(examples)!={row[0] for row in fields}:
    sys.exit('Workshop labels and examples differ')
out = [intro]
for k,label,_,_ in fields:
    _,a,b=examples[k]
    check='scene metadata' if k in ['movement','friction','oneWay','destructible','damage','damageStages','footprints','ripples'] else 'placement' if k in ['patch','offset','separate','diagonal'] else 'pixels'
    out.append(f'- [x] {label} · {check} at {a} and {b}\n')
out.append('\n## Ten groups of ten\n\n')
for name,items in groups.items():
    code,src,test,description=checks[name]
    for filename in (src,test):
        if not (root/filename).is_file():
            sys.exit('Missing evidence file '+filename)
    out.append(f'### {name}\n\n{description}\n\nSee `{src}` and `{test}`.\n\n')
    out.extend(f'- [x] {code}{i:02d} · {item}\n' for i,item in enumerate(items,1))
    out.append('\n')
out.append("""## Verification record for Desktop 0.5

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
""")
data=''.join(out)
target=root/'FEATURES.md'
if '--check' in sys.argv:
    if not target.exists() or target.read_text(encoding='utf-8')!=data:
        sys.exit('Checklist out of date. Run python3 scripts/checklist.py')
else:
    target.write_text(data,encoding='utf-8')
print('Checked 10 groups, 100 distinct features and evidence files')
