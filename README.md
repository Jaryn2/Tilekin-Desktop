# Tilekin Studio Desktop · 0.6 preview

Standalone Rust and Tauri desktop editor with a React and TypeScript interface. It runs without a game engine. The Unity package remains a separate product. Studio never discovers, updates or installs into existing game projects automatically.

[Advanced editor and verification](ADVANCED.md) · [Willow Inlet sample](Samples/Willow%20Inlet.tilekin) · [0.3 guide](PREVIEW-03.md) · [Permanent feature checklist](FEATURES.md) · [Try Ember Quay](Samples/Ember%20Quay.tilekin) · [Plan](PLAN-03.md)

## Download 0.6.0

[All release files](https://github.com/Jaryn2/Tilekin-Desktop/releases/tag/v0.6.0) · [Download the offline demo and checklist](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Engineering.html)

| Platform | File |
|---|---|
| Windows x64 | [Setup EXE](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Windows-x64-Setup.exe) |
| Mac with Apple Silicon | [Disk image](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Mac-Apple-Silicon.dmg) |
| Ubuntu 24.04 x64 | [DEB package](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Linux-amd64.deb) |
| Fedora 45 x64 | [RPM package](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Linux-x86_64.rpm) |

[Guide and sample projects](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-Guide-and-Samples.zip) · [Checksums](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-SHA256.txt) · [Verification report](https://github.com/Jaryn2/Tilekin-Desktop/blob/main/VERIFICATION.md)

Save a copy of your projects before upgrading. Windows and Linux packages are unsigned. The Apple Silicon app has a local signature without Apple notarization.

## New in the 0.6.0 preview

Press **⌘ K** or **Ctrl K** to find a tool. Try **Terrain solver** for a coastline, **Connected worlds** for a route or **Material graph** for a source tile. Use **Project health**, **Seam repair** and **Export inspector** before exporting. Open **Workspace** for layout and accessibility preferences.

[Engineering guide and diagrams](docs/engineering/README.md) · [200 implementation criteria](ENGINEERING-PLAN.md) · [Plugin examples](examples/plugins/README.md) · [Offline algorithm demo](docs/engineering/index.html)

![Desktop data flow](docs/engineering/architecture.svg)

## Export fixes in 0.5.1

To use the fixes with an existing project, regenerate your engine folder from a saved project and keep a copy of any changes you made to generated files.

- **GDevelop** uses Animated.json with Animated.png for motion. Pair Static.json with Atlas.png for a still map.
- **RPG Maker** B IDs 1–64 now follow the left bank in rows of eight. If you placed tiles using an earlier sheet, check your maps before replacing it.
- **GameMaker, Construct, Phaser, Defold and Bevy** now hold the final shifted frame during each tile's pause. Copy the new playback script and data together.
- **Unreal** includes a static Paper2D.json map alongside the texture and CSV. Review the [engine test results](VERIFICATION.md#desktop-export-checks-after-050) before importing.

## New in 0.5

Open [Fern Steps](Samples/Fern%20Steps.tilekin) in Workshop → Playtest to see the seasons change on a platformer. For a drawing exercise, start with [First Terrain](Samples/First%20Terrain/README.md) or open [Willow Inlet](Samples/Willow%20Inlet.tilekin). In Workshop, choose Shape. Hover or keyboard-focus a control to see a pair of examples. Pin an example to keep it in view. For seasonal artwork, weather, collision tracing, layered Unity maps and batch exports, see the [0.5 walkthrough](ADVANCED.md#workshop-and-scene-tools).

![Classic editor with editable material layers](docs/classic03.png)

![Advanced editor with editable terrain layers](docs/advanced04.png)

![Workshop transition brushes and editable test grid](docs/junctions.png)

![Tilekin Studio showing Clover Cay, the painting canvas and animation timeline](docs/desktop.png)

[Engine compatibility and test results](VERIFICATION.md) · [Development plan](PLAN.md) · [Separate Unity edition](https://github.com/Jaryn2/Tilekin-Studio)

## Install

Save any open project and close the previous copy first. Studio keeps one local recovery draft per user.

**Windows x64** — Run the setup executable and open Tilekin Studio from Start. Setup may need internet access to install Microsoft Edge WebView2. This preview is unsigned and Windows may display an unknown publisher warning. To remove it, close Studio and uninstall it from Apps in Windows Settings.

**Apple Silicon** — Open the disk image, drag Tilekin Studio to Applications, eject the image and launch the copy. This is an ad-hoc signed test build without Apple notarization. A copy transferred to a different Mac may trigger a macOS warning.

**Linux x64** — Download one unsigned preview package. Open a terminal in its folder and run the command for your distribution. Your package manager handles dependencies.

| Distribution | Install | Remove |
| --- | --- | --- |
| Ubuntu 24.04 | `sudo apt install ./Tilekin-Studio-0.6.0-Linux-amd64.deb` | `sudo apt remove tilekin-studio` |
| Fedora 45 | `sudo dnf install ./Tilekin-Studio-0.6.0-Linux-x86_64.rpm` | `sudo dnf remove tilekin-studio` |

Open Tilekin Studio from the applications menu or run `tilekin-studio` as your regular user. The packages require glibc 2.39 or newer and WebKitGTK 4.1.

## Make your first tileset

1. Start in Classic and pick a terrain. Click the book icon for 42 lessons and 24 guided paths.
2. Try Hollow in Test map. Paint with the pencil or erase a few squares. Arrow keys and Space work on the focused canvas. Switch to Atlas to see all 64 cells.
3. In Advanced, choose a game type and a rule mode. Four neighbors use sides. Eight include diagonals. Off keeps fill variants.
4. Select Draw to import a PNG or paint one tile. Choose the tile size first. Studio uses nearest-neighbor scaling, handles alpha as a cutout and derives borders from that source. Switching presets replaces source artwork. Undo restores it.
5. In Workshop, adjust the outline, rim light, shading or grain. The seed changes variation placement. Color swatches represent frequent colors from frame one.
6. Set 1–16 frames and 1–60 fps in Advanced → Motion. Use random starts or speed variation. Pause and click a frame to inspect all cells together. With reduced motion active, press Play to start.
7. Use Ctrl+S to save your editable project or Ctrl+Shift+S to save a copy. Ctrl+Z undoes an edit and Ctrl+Shift+Z redoes it. On Mac, use Command in place of Ctrl. Use the history icon to save named versions, compare them or reuse their color settings.
8. Select Export, choose one or more targets and pick a parent folder. Each target gets a README with setup instructions. Generated files in the same export folder are replaced on subsequent exports. Keep your own changes elsewhere. Use a fresh folder when reducing frame count if you need an exact loose-sprite inventory.
9. Enable Refresh exports on Save to update generated assets after saving the current document. This selection lasts for this session. Import the updated files in the target editor as needed.

## Projects and migration

Open Samples/Clover Cay.tilekin using the in-app File menu. A .tilekin file includes appearance, source pixels, animation, map cells, dimensions, seed and rules. On Mac, Studio stores the recovery draft and named snapshots in the Application Support folder for studio.tilekin.desktop. A recovered draft prompts for a save location. Save a separate project file for durable work.

File → Open .tilekin or Unity JSON supports the blueprint and map JSON from Tilekin for Unity. The importer preserves the source JSON in the legacy field and translates compatible values. Advanced biome presets use editable procedural parts. Object references, external materials, custom layer stacks and overrides require manual review. Use a .tilekin file for the desktop copy. Unity .asset files are outside this importer.

## Optional AI

AI → Offline applies local keywords such as "dark snow, 6 frames at 8 fps". AI → Codex uses the signed-in Codex CLI to propose settings. Review request displays the prompt before sending. The CLI receives project name, terrain catalog and selected settings. Studio excludes source art, map cells, legacy data and project files. Avoid entering sensitive content in the prompt. CLI account limits apply. The process runs in a temporary directory with a read-only sandbox and a two-minute timeout.

Use Current and Proposed to compare. Apply commits the proposal as an undoable edit. Discard keeps the existing document. Model output controls terrain settings. The Rust renderer generates the pixels. Neither REST nor MCP is required for the in-app workflow.

## Command line

The installed Mac binary is inside the app. In a terminal, use a working folder where you want the output.

```sh
studio="/Applications/Tilekin Studio.app/Contents/MacOS/tilekin-studio"
"$studio" default > example.tilekin
"$studio" render example.tilekin Atlas.png
"$studio" export example.tilekin Exports Godot Phaser Universal
```

For all destinations omit the target list. The exact keys are Unity, Godot, GameMaker, Unreal, Defold, Phaser, Construct, GDevelop, RPGMaker, Bevy and Universal.

### External tools

Start the executable with the single argument mcp using a standard-input/output MCP client. For example, after installing the app, this client configuration can be used in a TOML configuration that supports MCP servers.

```toml
[mcp_servers.tilekin_desktop]
command = "/Applications/Tilekin Studio.app/Contents/MacOS/tilekin-studio"
args = ["mcp"]
```

The process supports initialize, ping, tools/list and tools/call. Its tools operate on supplied documents and never write to the running editor. Pass an object with an optional project and, for propose, a prompt. Standalone tools include catalog, propose, preview, validate, inspect, palette, variants, rules, describe and patch. Use AI → Connect for a live review session. Omitting project uses the default terrain. Preview returns image content in MCP. A client can save a proposed JSON document as a .tilekin file for review in Studio.

Start the executable with serve for opt-in REST. It prints a loopback URL with a random port and a bearer credential to standard error. Send POST requests to /v1/catalog, /v1/propose, /v1/preview or /v1/validate with the same JSON argument object. Include Content-Length and Authorization with the exact Bearer value printed at startup. Browser Origin headers, foreign Host values and requests above 2 MB are rejected. REST preview returns base64 PNG bytes, cell IDs, a playback sequence and a neighbor lookup. Keep the credential private. Stop with Control-C. No service starts on desktop launch.

### Add an exporter

A separate program can consume an export directory. Run `python3 scripts/export_tsx.py Exports/Universal` to write a new Terrain.tsx alongside the atlas. The example uses only the Python standard library. It refuses to overwrite an existing TSX file. No third-party extension runs inside the app.

Terrain.json version 1 uses w by h row-major cells from the top left. Atlas.png contains eight columns by eight rows per frame. The square cell side is size pixels. The ids array contains zero-based indices. For each cell pick a frame from timeline using floor(elapsedSeconds × speeds[i] + offsets[i]) modulo the sequence length. Add 64 × frame to the base ID. The lookup array maps 256 clockwise neighbor masks, beginning with north at bit 0. Indices 46–55 are fill variants, 56–63 are backgrounds. Preserve the source directory and write derived assets to separate paths.

## Development

Use Rust 1.98.1, Node 22, npm, the Tauri 2 platform build dependencies and .NET 8 SDK with NativeAOT prerequisites. Use Xcode command line tools on macOS, the Visual Studio C++ workload on Windows, or clang and zlib development headers on Linux. Cargo builds and packages the standalone native Advanced renderer. The web interface requires the native command bridge. The source archive includes lockfiles, original reference art, test fixtures, engine templates, packaging scripts and a CI workflow.

```sh
npm ci
npm run build
cargo fmt --check
cargo clippy --locked --release --all-targets -- -D warnings
cargo test --release --locked
cargo build --release --locked
npm run desktop -- --bundles app
```

The last command builds a macOS bundle. For a locally signed Mac DMG, install dmgbuild 2.0.0 in a Python virtual environment and run `python3 scripts/macos.py Studio.dmg` on macOS after bundling. On Windows or Linux use `npm run desktop` for host packages. The desktop workflow can be run manually or triggered by pushing a tag matching `studio-v*`. The Mac preview was built locally on Apple Silicon. The [Windows installer workflow](.github/workflows/windows.yml) takes a desktop release tag such as `v0.1.0`, builds an x64 NSIS installer and tests it on a fresh Windows runner. It produces an artifact for review. The [Linux installer workflow](.github/workflows/linux.yml) builds DEB and RPM packages from a release tag, then tests them on Ubuntu and Fedora. Publishing to a release is a separate step.

### Recheck the build

```sh
export STUDIO="$PWD/target/release/tilekin-studio"
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
python3 tests/protocol.py "$STUDIO"
python3 tests/files.py "$STUDIO"
python3 tests/adapter_pixels.py "$STUDIO"
python3 tests/features.py "$STUDIO"
python3 tests/transfer.py "$STUDIO"
python3 tests/samples.py "$STUDIO"
python3 tests/workshop.py "$STUDIO"
SCENES_ONLY=1 node tests/ui.mjs
python3 scripts/checklist.py --check
cargo test --release --locked mcp_loopback -- --ignored
node tests/ui.mjs
"$STUDIO" export "Samples/Clover Cay.tilekin" QA
node tests/adapters.mjs QA
```

The file checks need Pillow and pytiled-parser. The UI harness supplies file-dialog stubs, sends rendering and proposal requests to Rust, and needs Chrome. To test the Phaser 3 scene, run tests/phaser.mjs with Node, the path to phaser.js and the path to QA/Phaser. The optional ignored Rust test codex_preview sends a real synthetic request to the signed-in account. See VERIFICATION.md for the checks performed and the remaining limits.


### Desktop verification

The feature list shown in Workshop also drives FEATURES.md. Regenerate with python3 scripts/checklist.py. CI checks for drift. To regenerate the material thumbnails after changing the Classic renderer, run cargo test --release generate_picker -- --ignored before building the interface.

The CLI accepts `tilekin-studio deliver PROJECT KIND NEW_FOLDER`. Use pack, share, world, building, variants, lights, starters, selection or unity for KIND. For selection, save a project with a custom batch first. For disposable Unity projects, use tests/SyncTest.cs without -quit and tests/WorldTest.cs followed by tests/ReloadCheck.cs in a new editor session. Use tests/ImportTest.cs separately with the Tilekin Unity runtime. Set TILEKIN_TRANSFER_TEST to the absolute transfer directory. The test writes RGBA output beside both input files.

### Preview fixtures

The desktop app uses the bundled art archive. Rebuilding it is optional. In a disposable Unity project with Tilekin 8.1 reference generators, use scripts/Generate.cs.txt as an editor script and execute Generate.Run. Pack the resulting studio-catalog directory with scripts/pack_catalog.py. Normal desktop builds require only the committed data.

For tests/Check.cs, use a disposable Unity project with the Clover Cay Unity export at Assets/Desktop and the test under Assets/Desktop/Editor. Run Check.Run in batch mode. For tests/TideTest.cs, export Samples/Tidepool Trail.tilekin into the same location, copy the test under Editor and run TideTest.Run. These checks generate and rebuild test assets.

## Testing the development branch

Large terrain regions split classification into deterministic row strips. A point quadtree indexes earlier settlements for road routing. The material graph now shows how many cached previews it reused. These changes follow the 0.6.0 release. Downloaded 0.6.0 binaries predate them.

[Share first-run feedback](https://github.com/Jaryn2/Tilekin-Desktop/issues/new?template=first-run.yml) · [Contributing and reproducing bugs](CONTRIBUTING.md)
