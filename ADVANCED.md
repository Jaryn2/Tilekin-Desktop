# Tilekin Studio Desktop 0.5.1

## Try a fully editable set

Open **Samples/Willow Inlet.tilekin** from File, then choose **Advanced → Layers**. This example has eleven layers and seven frames. To start fresh, choose **Ground** and the first thumbnail, **Clover Coast**. Each starting set replaces the current layer stack. Undo restores the previous design.

![Advanced in Desktop](docs/advanced04.png)

1. Select **Texture** and change **Blade height**. Select **Surface**, search for **Brick**, pick a swatch and go back to Texture. Try **Brick width**, **Brick height** and **Grout**. Seamless rounds the brick spacing to periods that fit the tile. Turn it off in Setup to see every increment.
2. Select **Corners** and paint the **Hollow** example. Adjust radius, erosion and sharpness. Blend width affects patterned corners. Try **Platform** and choose a starting set to see a ledge map on a 12 × 9 canvas. Use **Keep style** to retain your style and map.
3. Choose **Artwork** and **+ Add**. Import a square PNG up to 256 pixels wide. Save it as a project component for reuse. Under **Layer mask and motion**, a PNG's opaque pixels permit drawing. Transparent pixels hide the layer there.
4. For a single source tile, use **Blank set → Surface → Import square PNG** and turn on **Generate edges from tile**. Adjust the outer and inner corners separately. Extra edge or outline layers above a source can cover its shading.
5. Try **Color → Whole set** for a palette limit. A limit of zero leaves the output unrestricted. Load and save palette JSON for reuse. **Style** applies a separate look. Roll only changes unlocked layers. Expand **Protect settings on roll** to preserve individual properties.
6. In **Motion**, pick an effect and inspect several frames. Disable **Classic only** on a transferred Classic project to use Advanced effects. Four frames can sample slow and fast pulses identically. Try seven frames. Test wet effects on water and foam effects on exposed edges.
7. **Map**, **Atlas** and **Tile** switch the canvas. The default atlas uses Summer and Day. Enable seasonal artwork in Simulation to add the other 15 Unity phases. **Hide sets** gives the map more room.
8. Use **Build → Share editable Unity JSON** to take a design into Tilekin for Unity. Use **Unity palette** for engine assets and the importer. **Workshop → Unity transfer** includes editable JSON, a frozen pixel copy and the Desktop original. Keep the original for Desktop-only effects, notes and large maps.

Opening Advanced on a Classic set projects the same design into the layer panel. Its first edit commits the stack. The four Classic parts stay in their original order with their original choices. Add Advanced layers above them or choose a biome for the full procedural materials. Drawn sources and recipes offer **Edit as Advanced layers**. Save a copy before converting an old project. Earlier versions may reject newer project fields.

## Workshop and scene tools

Open **Samples/Fern Steps.tilekin** and select **Workshop → Playtest** to try a four-frame platformer. The clock changes light every four seconds and season every sixteen. Select **Workshop → Simulation** to change it.

![Shape preview for roots with a thin ledge](docs/workshop05.png)

1. **Learn a setting.** In Workshop, search for “slope” or “rain”. Use the arrow keys to move through the results and Enter to jump. Focus or hover a slider to compare two sample settings. The pin holds the example in place. Click its title to hide examples. Variation colors identify different fill choices. Gameplay examples show what to try in Playtest.
2. **Make a ledge.** In Shape, choose Clean, Natural, Rocky, Ruined or Overgrown. Profiles turn on Platformer and update the wall, slope and cracks. Turn off Apply ledge settings to compare. Leave space beneath a thin ledge for hanging roots and vines. Undo restores prior settings.
3. **Bring back a sheet.** In Pixels, open Import sheet and copy frames. Use unpadded tiles at the current size. Compact uses eight columns, Hollow uses twenty. Stack eight rows per frame for up to sixteen frames. A sheet import replaces the timeline, locks and edits with pixel overrides. Save a copy first. Advanced stacks can unpack arbitrary PNG grids into a library of up to 1,024 components. Copy to next frame wraps to the first frame.
4. **Animate the surface.** In Motion, choose Source strip. Use 2–16 square frames in a horizontal or vertical strip, or a grid at the current size. For a grid, frames read left to right, then down. The first frame becomes the surface artwork. A stack without a visible Advanced surface switches to single-tile mode. Undo restores the old stack. In Animation, Animated tiles % picks the cells that play. Loop chance % changes the pause between cycles.
5. **Preview a season.** Open Simulation on an Advanced set. Select Use seasonal artwork, a season and a time. Enable Cycle day and night and Advance season each day to animate the calendar. Open Playtest. The first render of each phase can take a moment. A Unity export adds 15 sheets to the default summer daytime atlas. Large tiles and long timelines need more memory.
6. **Place props.** Open Patch colors and props in Simulation. Import a square PNG, set the chance to 100% and try a small spacing. Use Exposed tops only for a platformer. Set Wind in Environment before tuning wind speed. Add snow accumulation or spreading vegetation and try Playtest. The map preview approximates runtime tints. The Unity script updates nearby props within twelve cells of the actor or map center.
7. **Trace collision.** In Simulation, turn on Trace collisions from opaque pixels. Transparent holes remain empty. A pixel with alpha at least 128 counts as solid. Detailed art can make many rectangles. For simpler physics, switch tracing off and choose Grid or draw a polygon. Per-piece overrides live in Pixels.
8. **Export a scene.** In Workshop → Export choose Lighting maps and alpha mask, Editable settings JSON or Unity map with three layers as needed. Use a fresh folder. In Unity, build the palette from Terrain.json. Studio Map.prefab includes Background, Terrain and Details. Duplicate the generated prefab before editing it. The standard static tile option omits the scene script.
9. **Connect gameplay.** On an existing Unity Tilemap attach StudioWorld and set Brush to Brush.asset. Assign Actor and set Foot Offset at its feet, or call Step from your controller. Connect On Step to an AudioSource or supply step particles. Implement ITerrainVisitor on the actor for speed, damage, climbing and ice. Hit and Repair are explicit gameplay calls. Use a TilemapCollider2D and your own character controller for game physics. Keep one set of the generated scripts in the Unity project.
10. **Share editable sets.** Open Collection → Custom batch. Check sets across biomes and export the selection or all 104 starters. Each entry has a PNG and an editable .tilekin project. The map carries over. Your original edits and animation tracks stay in your open project. Settings JSON can include art and map content. Review before sharing.

## Implementation and evidence

Desktop uses Rust and Tauri for the project, local storage, automation, preview pipeline and export. The Advanced renderer is a separate, bundled native executable built from a Desktop copy of Tilekin's engine-independent C# drawing code. It uses .NET NativeAOT at build time. No Unity installation, managed runtime, or online service is required for these editing tools. Keep both executables together. The Classic renderer remains Rust. Neither build reads a Unity checkout.

The test baseline is Tilekin Studio for Unity 8.1. The reference sheets are captured at 16 px using Summer and Day. The comparison checks raw pixels for every cell and every frame. The fixture archive also supports older Desktop documents.

| Area | Verification |
|---|---|
| Starting artwork | 104 starting sets and 962 biome kit designs through Desktop RPC and the PNG exporter compared with Unity reference pixels |
| Catalog controls | All 717 layer selections, 78 palettes, six looks, nine blend modes and six placement options rendered and decoded. This tests valid output, not uniqueness of every selection. |
| Edited artwork | 90 before-and-after render probes across material, light, shape, mask, surface, detail, weather and motion parameters |
| Additional inputs | All 12 Classic starting sets before and after conversion, eight templates, a blank project, six sizes, four seasons and four light phases |
| Animation | All 42 effects compared at seven frames on Clover Coast |
| Interface | Browser-driven editor tests with the compiled Desktop command bridge, simulated file dialogs, layers, locks, component import and reuse, undo, size changes and all seven sections |
| Editor exchange | Willow Inlet, seven frames, eleven layers. Both JSON forms were opened by the Unity 6000.7.1f1 reference renderer in a disposable project. Their RGBA outputs were compared with Desktop and the reopened projects |
| Export | Pixel lock and PPU metadata checks and matching sheets for ten targets and Universal. Separate Unity 6000.7 editor test for the importer, animation, brush, junction and palette rebuild |

The 0.5 probes add 44 paired Workshop checks, all 24 tutorial routes, two design bundles and seven styles, a nonstandard canvas, 16 exported phases, editable starter batches, sheet and grid import and generated Unity scene checks. See FEATURES.md for the evidence by area.

### Testing a Desktop export

Open a saved project and export to a fresh folder. Each target includes a README with the tile size, frame count, speed and map dimensions. Keep that folder together when copying a sample.

**GDevelop** — Add an External Tilemap, select Animated.json and Animated.png and leave the external tileset JSON empty. Set animation FPS to the exported value and speed scale to 1. The horizontal sheet bakes the shared timeline, including holds and reverse order. If it would exceed 8,192 pixels in width, the export README explains the first-frame fallback. Reduce tile size or shorten holds to restore motion. For a still map use Static.json with Atlas.png.

**RPG Maker** — Use 48 px tiles and assign the sheets in their matching slots. B0 stays blank. The first row ends at B7 and B8 starts the second row. A5 contains normal terrain. A1 samples three frames and A2 uses one. Test corners and seams in a disposable map.

**Unreal** — Try importing Paper2D.json with Paper2D.png beside it. If the editor does not recognize the map, apply Paper 2D settings to the texture, create a Tile Set with the exported tile size and use Grid.csv for zero-based placement.

See [the engine matrix](VERIFICATION.md#desktop-export-checks-after-050) for runtime coverage and [the test guide](tests/engines/README.md) for local reproduction.

### Parity boundaries

- [Windows, Ubuntu, Fedora and Apple Silicon test results](VERIFICATION.md) include installer limitations. Desktop-generated files passed live Unity 6000.3.31f1 and 6000.7.1f1 editor tests. Other game engines have different levels of verification.
- Design interchange supports JSON. Unity project assets, PhysicsMaterial2D references, scene links, selected asset batches, existing palettes and editor callbacks still need Unity. The Desktop palette action exports files for Unity to import. It does not modify an open Unity project.
- Advanced design JSON stores the full Desktop map, terrain overrides, extra layers, keyframes, weights, holds and locks in a Desktop extension. Unity reads its 12 × 9 map and native fields. A Unity re-save can discard the extension. Keep the .tilekin master for notes, bookmarks and revision history. Use Pixel copy when exact pixels matter.
- Tutorial content, examples, history and branch management, camera controls, workshop navigation, packaging, and AI connections use Desktop workflows. First Terrain includes the two original design bundles, source images and seven styles. Project assets, Unity scenes and editor-specific tools stay in Unity. Hosted Codex verification used a synthetic document.
- These checks cover named settings and representative materials. They cannot establish equivalence of every control combination, custom mask, timeline, interactive shortcut, editor-only operation or third-party engine runtime.

## Repeat the tests

Build with the instructions in README.md. Install Pillow for the Python probes. Set STUDIO to the path of the built executable. For the interface test set CHROME to the local Chrome executable. Run from the repository root.

```sh
python3 tests/advanced.py "$STUDIO" --all
python3 tests/options.py "$STUDIO"
python3 tests/settings.py "$STUDIO"
python3 tests/roundtrip.py "$STUDIO"
python3 tests/features.py "$STUDIO"
python3 tests/workshop.py "$STUDIO"
python3 tests/transfer.py "$STUDIO"
python3 tests/samples.py "$STUDIO"
SCENES_ONLY=1 node tests/ui.mjs
node tests/ui.mjs
```

To verify the editor exchange again, deliver the Willow Inlet project with the unity delivery type. Run tests/ImportTest.cs in a disposable Unity project containing the Tilekin runtime. Set TILEKIN_TRANSFER_TEST to the absolute delivery folder, run ImportTest.Run, and pass that folder as the final argument to tests/roundtrip.py.

The helper's catalog command produces ui/advanced.json. Regenerate the biome, edge and wall thumbnails with scripts/icons.py and the path of tilekin-weave. The float blend in renderer/Recipe.cs uses wider intermediates to reproduce the Unity Mono color rounding on the reference sheets.


To test the seasonal map importer, run `python3 tests/climate.py "$STUDIO" ClimateQA` with a fresh destination. Copy the contents of ClimateQA/Unity to Assets/Desktop in a disposable Unity project with 2D Sprite and Tilemap Editor installed. Copy tests/ClimateTest.cs into Assets/Desktop/Editor and run ClimateTest.Run in batch mode. This test creates and updates assets in that disposable directory.
