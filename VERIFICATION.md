# Tilekin Studio Desktop 0.6.0 · Verification

[Public downloads](https://github.com/Jaryn2/Tilekin-Desktop/releases/tag/v0.6.0) · [Tagged source](https://github.com/Jaryn2/Tilekin-Desktop/tree/v0.6.0) · [Engineering checks](https://github.com/Jaryn2/Tilekin-Desktop/blob/main/docs/engineering/README.md)

The installers were built from [edc3c5b](https://github.com/Jaryn2/Tilekin-Desktop/commit/edc3c5be57141b237e3f07a28876db61a9252b0b). The standalone editor includes a native renderer and its own Advanced rendering sidecar.

| Installer | Checks |
| --- | --- |
| [Windows x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/53011607561) | Clean NSIS installation, responsive editor window, Advanced renderer, samples, project round trips, settings, export pixels, file and protocol tests, uninstall |
| [Ubuntu 24.04 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/53011611356) | APT installation, desktop entry, graphical launch under Xvfb, installed application tests, uninstall |
| [Fedora 45 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/53011611356) | DNF installation in a Fedora container, unprivileged graphical launch under Xvfb, installed application tests, uninstall |
| Apple Silicon | Downloaded the staged DMG from GitHub, compared bytes, verified the signature, mounted and copied the app to an isolated folder, ejected the image and verified a visible editor window |

The Mac installer also passed 1,066 reference sheet comparisons, 717 layer selections, 90 Advanced settings and 44 Workshop checks. Browser tests used the installed Rust executable with simulated native dialogs. They covered concurrent grid edits, branch conflicts, history, accessibility checks and responsive layouts.

The installed Mac application exported ten engine folders plus Universal. Tests included Godot, Phaser, GDevelop, Defold, Bevy, Tiled and RPG Maker MV runtime or rendering checks. Construct used a mock. GameMaker syntax and files, Unreal grid data and Unity export files were checked without certifying those editors. Simulated playback can differ from native rendering. See the engineering guide for limitations.

Windows and Linux installers are unsigned. The Mac build uses an ad hoc signature without notarization.

### Installer checksums

| Asset | Bytes | SHA-256 |
| --- | ---: | --- |
| Tilekin-Studio-0.6.0-Windows-x64-Setup.exe | 13,079,438 | `b1d6599834f38fb6a10f5da783e3e8ea0b8b3b77d710f8732d2199e9579074f4` |
| Tilekin-Studio-0.6.0-Mac-Apple-Silicon.dmg | 14,480,384 | `3b37e0c48a445ffdc4a8a343fabc4d266ee9789a2ffc86aa69b02f1a2f7cd441` |
| Tilekin-Studio-0.6.0-Linux-amd64.deb | 16,775,044 | `6b68c6f81fbf5d7655926ba02fb01e44a731c4e0d9f04ad65f1663c3a0cd0dfb` |
| Tilekin-Studio-0.6.0-Linux-x86_64.rpm | 16,781,558 | `dcc7e0658c09e2dbc8a4c0b2b50f31cabc9f350c039cc85ba5cc5aa330d7320d` |

All ten public release attachments were downloaded from GitHub and matched the staged files byte for byte. The [SHA-256 manifest](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.6.0/Tilekin-Studio-0.6.0-SHA256.txt) covers the other nine files. The [additional macOS runner check](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/53011652782) tracks the same disk image by digest.

## Earlier releases

[Release files](https://github.com/Jaryn2/Tilekin-Desktop/releases/tag/v0.5.1) · [Feature checklist](FEATURES.md) · [Testing instructions](ADVANCED.md)

## 0.5.1 packages

All four packages use [v0.5.1](https://github.com/Jaryn2/Tilekin-Desktop/tree/v0.5.1) at [fac3aff](https://github.com/Jaryn2/Tilekin-Desktop/commit/fac3affb2cf5f4dd22d203eea93a9cdc921a9a75). The Windows and Linux files came from the verified Actions artifacts. The Apple Silicon disk image was built locally. A fresh download from the GitHub draft matched the original byte for byte.

| Platform | Installed application checks |
|---|---|
| [Windows x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52622080687) | Installed the NSIS setup on a clean runner, checked the responsive window and bundled renderer, exercised exports and APIs, then uninstalled. |
| [Ubuntu 24.04 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52622085809) | APT installed the DEB. Validated desktop integration, launched with X11 software rendering, tested the installed app and removed it. |
| [Fedora 45 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52622085809) | DNF installed the RPM in a container. Verified desktop integration and a non-root X11 launch, ran the app checks and removed the package. |
| macOS on Apple Silicon | Mounted the re-downloaded disk image, copied the app into a temporary install folder, ejected the image, verified the signature and confirmed a visible editor window with a separate local profile. The [initial hosted test](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52622355850) could not fetch an unpublished attachment. GitHub canceled its retry before assigning a runner due to capacity. See the [fresh run](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52626185802) for the current hosted result. |

The installed builds passed export layout checks at 8, 16, 24, 32, 48 and 64 px. On the local Mac, a copy from the disk image also passed the browser editor suite, Workshop comparisons and controlled engine probes. The browser suite uses simulated file dialogs. See the engine matrix below for the limits of each integration.

The Mac build is ad hoc signed without Apple notarization. Windows and Linux packages are unsigned. Save a backup before upgrading and export to a new folder to protect edited files.

The downloaded Mac app matched all 1,066 stored reference sheets pixel for pixel. It also rendered 717 layer choices and all palette, style, blend and placement options in the catalog test. These checks used the Desktop test fixtures. The Unity product remained separate.

All eight public attachments were downloaded and compared byte for byte with the staged files. The [checksum file](https://github.com/Jaryn2/Tilekin-Desktop/releases/download/v0.5.1/Tilekin-Studio-0.5.1-SHA256.txt) covers the seven other attachments.

### Installer checksums

| File | Bytes | SHA-256 |
|---|---:|---|
| Tilekin-Studio-0.5.1-Windows-x64-Setup.exe | 11,343,095 | `5047d97f5af327e9397fea58468d03ba8766dc552c429fac7fdf12deddb755eb` |
| Tilekin-Studio-0.5.1-Mac-Apple-Silicon.dmg | 12,742,144 | `968b32b428e088949ae3bb4ab32de5c4af9f2845d7f026cd09b46cd7152fa349` |
| Tilekin-Studio-0.5.1-Linux-amd64.deb | 14,384,236 | `fded521991948e06cb280ea150071217237d72dc62489f9944e6e2f50abab5b6` |
| Tilekin-Studio-0.5.1-Linux-x86_64.rpm | 14,389,947 | `adace3d9cb0e4eb2c1451476f0fded63228c9884d9c3e9db10802c19f50b6a03` |

## Previous packages · 0.5.0

The Windows and Linux packages came from tag v0.5.0 at aa5e711. The Mac image was built from 6739209. The change between those revisions only added installer checks and pinned test checkouts. Desktop uses a Rust application and a bundled native renderer. The installer includes both programs.

| Environment | Checks |
|---|---|
| [Windows x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52616695218) | Clean hosted runner, NSIS setup, responsive window, installed renderer, export, APIs and uninstall |
| [Ubuntu 24.04 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52616699356) | APT install, desktop entry validation, X11 software rendering, installed renderer, export, APIs and uninstall |
| [Fedora 45 x64](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52616699356) | DNF install in a container, desktop entry validation, non-root X11 launch, installed renderer, export, APIs and uninstall |
| [Apple Silicon on macOS 26](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52617862564) | A clean runner checked the release DMG SHA-256, mounted it, copied the app to Applications, ejected the image, verified the local signature and confirmed a visible editor window. The installed app passed file, REST, MCP, sample, round-trip and 44 paired Workshop checks. A separate local test opened and canceled Save. |

All three installed Windows and Linux applications passed 90 paired setting checks, 42 motion variants, six sizes, four seasons and four lighting phases. The two design bundles and seven styles rendered. Willow Inlet passed editable and pixel-copy round trips, locked pixel checks and atlas comparison across 11 targets. The Linux screenshots showed the starting terrain and its controls.

The first Windows and Linux test builds exposed a dependency on the Cargo test executable directory. The successful workflows used Rust 1.98.1 on both platforms. The test harness on main now looks up the compiled renderer independently of Cargo's test layout. A Mac test that overrode the system home directory also prevented the native Save panel from starting. Relaunching the disk image copy with a separate draft directory and the normal macOS service environment resolved this.

## Unity import

An automated test ran on **6000.3.31f1** and **6000.7.1f1** in separate, disposable projects. It exercised the Desktop-generated files without installing Tilekin for Unity. Both runs passed the following checks.

- Repeat palette builds preserved asset identity. Animated tiles played, adjacency worked and appending to an existing palette preserved the original tiles.
- Standard tiles, rule overrides, custom colliders and transition brushes matched the fixture.
- Contact, breakage, repair, day and season changes worked. The polygon survived restarting the editor. A sync marker refreshed the brush.
- All 16 season and lighting phases selected the expected sprites. The fixture verified transparent-hole outlines, fixed fills, zero animated percentage, three map layers and step and break callbacks.

To repeat, use a licensed Unity editor, an absolute path to the Desktop executable and a new scratch directory. The script creates its own project and refuses to reuse an existing folder.

```sh
python3 tests/unity_matrix.py "$STUDIO" "$UNITY_EDITOR" "$NEW_SCRATCH_DIRECTORY"
```

## API and engine scope

Local REST, MCP over standard input, and MCP loopback passed. A separate signed-in Codex CLI request on a synthetic document returned Frostfall with three frames at eight fps and kept the original map. It did not use a customer project.

## Desktop export checks after 0.5.0

These results cover the export changes in 0.5.1. [Repeat these checks](tests/engines/README.md) using a disposable fixture. All 11 export folders include the shared atlas and metadata.

| Destination | Evidence | Boundary |
|---|---|---|
| Unity | The two released editor builds passed the tests described above. | Prior run. This update leaves the Unity adapter and separate Unity product untouched. |
| Godot 4.4.1 | Headless import, terrain data, 64 tiles, four frames and 108 map cells. | Per-cell speed variation needs custom logic. |
| Phaser 3.90 | The browser scene advanced 108 cells and retained the tile IDs. A controlled clock verified pause, offset, restart and a frozen neighbor. | Canvas scene. |
| Defold 1.14.2 | Built and launched an Apple Silicon bundle. The Lua test read both tile indices back for all eight ticks. | No editor painting test. |
| Bevy 0.16.1 | A headless App ran the exported animation system against two sprite components for eight updates. | No GPU window or asset-loading test. |
| GDevelop 5.7.290 | Its shipped External Tilemap parser and Pixi WebGL renderer matched reference pixels for the static map, a four-frame loop and a 15-tick reversed ping-pong sequence with holds, rest and wraparound. | Tested the runtime modules with a controlled clock. Animation uses a shared speed. |
| RPG Maker | MV CoreScript drew all 64 B and 64 A5 tiles with exact pixels and a blank B0. Exercised 48 A1 and A2 shapes. 45 A1 shapes visibly changed for this sample. | MZ editor import and visual seam quality remain open. A1 and A2 approximate the artwork. |
| Unreal Paper 2D | Tiled 1.12.2 loaded Paper2D.json and rendered every pixel correctly at 8, 16, 24, 32, 48 and 64 px. Grid.csv matched the map. | Static only. Unreal's importer was unavailable. |
| GameMaker | Parsed Motion.gml with @bscotch/gml-syntax 1.1.1. Verified all 256 masks, the reserved blank and every frame in six sheet sizes. | No vendor compile or playback. |
| Construct 3 | Ran terrain.js against a simulated Tilemap. Checked map IDs, animation, start offset, pauses, restart and an inactive cell. | No Construct project run. |
| Universal | Parsed Tiled map animation, checked all 256 individual PNGs for the sample and verified the generated TSX animation entries. | No new Aseprite editor run. |

The local release profile passed 26 default Rust tests and the separate MCP loopback probe. The hosted Codex request and thumbnail generator were excluded from this pass. The browser editor test, 90 setting comparisons, 42 motion variants, 44 Workshop checks, transfer, samples and local API checks passed. No new Unity installation was needed.

## Remaining limits

Windows and Linux packages are unsigned. The Mac build is ad hoc signed and unnotarized. A second physical Mac, native picker completion on each OS, Wayland and hardware-specific rendering still need hands-on checks. The external editor workflows for GameMaker, Unreal, Construct, GDevelop and RPG Maker have not been exercised in those editors. Guided paths were traversed automatically. This does not establish first-time user comprehension or exhaustive equivalence for every combination of settings.

---

# Tilekin Studio 0.1.0 · Desktop test report

Linux x64, Windows x64 and Apple Silicon builds are available for testing. This is a standalone preview. Full feature parity with every Tilekin Unity tool and public store distribution remain outside this build.

## Linux x64 installers

[GitHub Actions run 52472301877](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52472301877) built both packages from tag `v0.1.0` at `812085e`. Eight Rust tests passed. The optional signed-in Codex test was skipped.

| Environment | Installer | Result |
| --- | --- | --- |
| Ubuntu 24.04 runner | DEB with APT | Installed, launched, passed file and API tests, removed |
| Fedora 45 container | RPM with DNF | Installed, launched, passed file and API tests, removed |

Both checks validated the application menu entry and ran the installed editor as a regular user. Screenshots from virtual X11 displays showed the Clover Cay map, terrain library and animation timeline. The installed executables generated files for the ten engine destinations and Universal, passed file checks and responded to MCP and REST requests. These tests did not import the files into each engine on Linux.

The packages are unsigned. Testing used software rendering. Wayland, hardware acceleration, native file dialogs, other distributions and ARM devices remain untested.

## Windows x64 installer

[GitHub Actions run 52470223761](https://github.com/Jaryn2/Tilekin-Desktop/actions/runs/52470223761) built the NSIS installer from tag `v0.1.0` at `812085e` on Windows Server 2025. Eight Rust tests passed. The optional signed-in Codex test was skipped.

A second Windows Server 2025 runner silently installed the package to a path containing spaces, launched the editor and checked that its window responded. The installed executable passed the file and export suite across eleven destinations, MCP and REST tests. The uninstaller removed the executable. The public installer matched the SHA-256 digest of the tested copy.

This unsigned preview has not been manually tested on Windows 10 or 11. The automated run did not walk through the installer dialogs, edit a project in the Windows UI or test a live Codex account. The engine checks below describe the Mac testing.

## Mac testing across the ten phases

| Phase | Implementation and verification |
| --- | --- |
| 1 · Isolation | Separate Rust workspace. The Unity repository was clean before and after at 3d5d6d94fac47763a14a7f183a0a5bcf781053a2. Twelve native-resolution reference atlases matched decoded RGBA pixels. The neighbor table matched all 256 entries. The project includes five layouts and one sample Unity JSON file. |
| 2 · Terrain | Rust tests covered 47 canonical masks, diagonal gating, seeded selection, all three projections and the three rule modes. The UI exercised 8, 16, 24, 32, 48 and 64 px, including eight animation frames. |
| 3 · Desktop | Native Mac launch, project save, reopen, batch export, sync on save and draft recovery succeeded. The UI harness checked widths 320, 640, 680, 700, 820, 980 and 1340 and all ten tutorial highlights. The desktop window minimum is 680 × 560. |
| 4 · Customization | Terrain changes, Workshop adjustments, workspace persistence and proposal comparison passed in the UI harness. SQLite tests covered a draft and a named snapshot. No full screen-reader audit was performed. |
| 5 · Drawing | Tests exercised painting, erasing, undo and redo, source drawing by keyboard, PNG input, timeline selection, play and pause, and a known isometric paint coordinate. Export checks verified timing, speed and position offsets. |
| 6 · Files | A native .tilekin save reopened successfully. Rust tested inline artwork, settings round trips, malformed and future schemas, migration and preserving Unity source JSON. Custom Unity layers can look different. |
| 7–8 · Export | All ten targets and Universal generated. The standalone app refreshed all eleven destinations with one Save. The engine table below separates real host tests from file checks. The example external TSX exporter produced 256 frame records. |
| 9 · Automation | MCP handshake, tool listing, offline proposal, PNG preview and malformed calls passed. REST checks covered valid requests, bearer token, Host, Origin, size and JSON errors. A live signed-in Codex request in the app copied from the DMG returned snow at six frames and 8 fps. Discard restored Clover Cay at four frames and 6 fps. |
| 10 · Packaging | Rust fmt, Clippy with warnings denied, eight automated tests, a separate live Codex test, TypeScript and Vite passed. The final DMG passed hdiutil verify. After copying the app and ejecting the volume, strict codesign validation passed and the executable matched the bundled binary byte for byte. File, UI, REST and MCP tests were rerun against this copy. |

## Engine results

| Destination | What was checked | Remaining checks |
| --- | --- | --- |
| Unity 6000.7.1f1 | In a disposable project the editor importer created a palette, 256 sprites and 256 neighbor lookups. Two builds kept the same brush GUID. Adjacent cells refreshed the edge. | Long-running animation, game builds and other Unity releases. The user's Unity project was excluded. |
| Godot 4.4.1 | Headless import loaded the TileSet, 64 cells, terrain data, four frames and 108 map positions. | Editor painting across terrain combinations. Per-cell speed variation requires custom logic. |
| Phaser 3.90 | A browser scene created 108 cells. Frame indices advanced while the underlying IDs stayed stable. | Additional browser and projection combinations. |
| Defold 1.14.2 | Bob compiled the tile source, tilemap and Lua motion script in a disposable fixture. | Visual playback on device. |
| Bevy 0.16.1 | cargo check passed for the generated project. A dependency reported a future incompatibility warning for block 0.1.6. | Graphical runtime and future dependency upgrades. |
| GameMaker | Verified the blank first cell, sheet size and all 256 entries of AutoTiles.csv. | GML playback and Auto Tile editor configuration. |
| Unreal Engine | Checked Paper 2D output files and matching CSV cell IDs. | Editor import. This profile is static. |
| Construct 3 | Ran the script against a simulated Tilemap object and verified changing frames and stable IDs. | Actual Construct project playback. |
| GDevelop | Checked the static map, atlas and ID mapping. | External Tilemap import and animation compatibility. |
| RPG Maker MZ | Generated B, A5, A1 and A2 sheets. Verified the reserved first B cell and dimensions. | Editor import, quadrant seams and three-step A1 motion. Conversion is approximate. |
| Universal | Independently parsed Tiled map dimensions, IDs, timing, GIF frame count, Aseprite chunks and pixel buffers, and 256 individual PNG files. | Visual inspection in Aseprite and additional map editors. |

The ten engine profiles have different capabilities. Use a disposable project for a first import. Projection and timing support depend on the target editor. The Mac app binary is arm64 and locally ad-hoc signed. Apple Developer ID signing and notarization were unavailable. Intel Mac installation remains untested.
