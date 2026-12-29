"""Sync the permanent Desktop checklist with the labels shown in Workshop."""
import json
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
intro="""# Tilekin Studio 0.4.0 · permanent feature checklist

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

"""
out = [intro]
for name,items in groups.items():
    code,src,test,description=checks[name]
    for filename in (src,test):
        if not (root/filename).is_file():
            sys.exit('Missing evidence file '+filename)
    out.append(f'### {name}\n\n{description}\n\nSee `{src}` and `{test}`.\n\n')
    out.extend(f'- [x] {code}{i:02d} · {item}\n' for i,item in enumerate(items,1))
    out.append('\n')
out.append("""## Open verification

- [ ] Exercise native file pickers, drag installation and first launch on another Mac.
- [ ] Rebuild and test Windows and Linux installers for 0.4.0.
- [ ] Test the updated Sprite importer in Unity 6000.3 and test remaining adapters inside their editors.
- [ ] Check remaining parameter combinations, editor-only features and engine runtimes side by side. See ADVANCED.md for the tested subset.
- [ ] Run each complete guided path with a first-time user. Browser coverage includes all lesson destinations and one full guided sequence.
- [ ] Verify a hosted Codex request separately. The local REST and MCP tests do not contact a hosted service.
""")
data=''.join(out)
target=root/'FEATURES.md'
if '--check' in sys.argv:
    if not target.exists() or target.read_text(encoding='utf-8')!=data:
        sys.exit('Checklist out of date. Run python3 scripts/checklist.py')
else:
    target.write_text(data,encoding='utf-8')
print('Checked 10 groups, 100 distinct features and evidence files')
