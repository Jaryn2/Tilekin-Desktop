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
