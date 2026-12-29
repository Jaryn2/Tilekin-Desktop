# Tilekin Studio Desktop 0.4.0

## Try a fully editable set

Open **Samples/Willow Inlet.tilekin** from File, then choose **Advanced → Layers**. This example has eleven layers and seven frames. To start fresh, choose **Ground** and the first thumbnail, **Clover Coast**. Each starting set replaces the current layer stack. Undo restores the previous design.

![Advanced in Desktop](docs/advanced04.png)

1. Select **Texture** and change **Blade height**. Select **Surface**, search for **Brick**, pick a swatch and go back to Texture. Try **Brick width**, **Brick height** and **Grout**. Seamless rounds the brick spacing to periods that fit the tile. Turn it off in Setup to see every increment.
2. Select **Corners** and paint the **Hollow** example. Adjust radius, erosion and sharpness. Blend width affects patterned corners. Try **Platform** and choose a starting set to see a ledge map on a 12 × 9 canvas. Use **Keep style** to retain your style and map.
3. Choose **Artwork** and **+ Add**. Import a square PNG up to 256 pixels wide. Save it as a project component for reuse. Under **Layer mask and motion**, a PNG's opaque pixels permit drawing. Transparent pixels hide the layer there.
4. For a single source tile, use **Blank set → Surface → Import square PNG** and turn on **Generate edges from tile**. Adjust the outer and inner corners separately. Extra edge or outline layers above a source can cover its shading.
5. Try **Color → Whole set** for a palette limit. A limit of zero leaves the output unrestricted. Load and save palette JSON for reuse. **Style** applies a separate look. Roll only changes unlocked layers. Expand **Protect settings on roll** to preserve individual properties.
6. In **Motion**, pick an effect and inspect several frames. Disable **Classic only** on a transferred Classic project to use Advanced effects. Four frames can sample slow and fast pulses identically. Try seven frames. Test wet effects on water and foam effects on exposed edges.
7. **Map**, **Atlas** and **Tile** switch the canvas. Season and light are preview controls. Exports use Summer and Day. **Hide sets** gives the map more room.
8. Use **Build → Share editable Unity JSON** to take a design into Tilekin for Unity. Use **Unity palette** for engine assets and the importer. **Workshop → Unity transfer** includes editable JSON, a frozen pixel copy and the Desktop original. Keep the original for Desktop-only effects, notes and large maps.

Opening Advanced on a Classic set projects the same design into the layer panel. Its first edit commits the stack. The four Classic parts stay in their original order with their original choices. Add Advanced layers above them or choose a biome for the full procedural materials. Drawn sources and recipes offer **Edit as Advanced layers**. Save a copy before converting an old project. Earlier versions may reject newer project fields.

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

### Parity boundaries

- Tested release candidate for Apple Silicon. The DMG is signed locally and has no Apple notarization. A fresh-machine installation, native dialogs, Windows and Linux builds, Unity 6000.3 and in-engine execution of all adapters remain unverified for 0.4.
- Design interchange supports JSON. Unity project assets, PhysicsMaterial2D references, scene links, selected asset batches, existing palettes and editor callbacks still need Unity. The Desktop palette action exports files for Unity to import. It does not modify an open Unity project.
- The 12 × 9 Unity design map, additional Desktop compositor layers, keyframe tracks, world data and editor preferences do not all round-trip in editable JSON. A frozen copy preserves delivered pixels. Keep the .tilekin master.
- Tutorial content, examples, history and branch management, camera controls, workshop navigation, packaging, and AI connections use Desktop workflows. The full Unity sample archive, scene integrations and Unity editor-specific tools are separate. No hosted AI request was made.
- These checks cover named settings and representative materials. They cannot establish equivalence of every control combination, custom mask, timeline, interactive shortcut, editor-only operation or third-party engine runtime.

## Repeat the tests

Build with the instructions in README.md. Install Pillow for the Python probes. Set STUDIO to the path of the built executable. For the interface test set CHROME to the local Chrome executable. Run from the repository root.

```sh
python3 tests/advanced.py "$STUDIO" --all
python3 tests/options.py "$STUDIO"
python3 tests/settings.py "$STUDIO"
python3 tests/roundtrip.py "$STUDIO"
python3 tests/features.py "$STUDIO"
node tests/ui.mjs
```

To verify the editor exchange again, deliver the Willow Inlet project with the unity delivery type. Run tests/ImportTest.cs in a disposable Unity project containing the Tilekin runtime. Set TILEKIN_TRANSFER_TEST to the absolute delivery folder, run ImportTest.Run, and pass that folder as the final argument to tests/roundtrip.py.

The helper's catalog command produces ui/advanced.json. Regenerate the biome, edge and wall thumbnails with scripts/icons.py and the path of tilekin-weave. The float blend in renderer/Recipe.cs uses wider intermediates to reproduce the Unity Mono color rounding on the reference sheets.
