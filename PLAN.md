# Tilekin Studio | 100 delivery checks

Each phase has ten acceptance criteria. See VERIFICATION.md for actual coverage. Engine import and playback are separate from generating files.

## 1 · Preserve Unity and establish baselines
1. Isolate Studio source and build outputs.
2. Record the Unity commit and clean status.
3. Collect twelve reference sheets.
4. Capture the five original map layouts.
5. Retain the 256 neighbor reference results.
6. Compare identity renders with all reference pixels.
7. Verify the seeded hash against the Unity algorithm.
8. Test diagonal gating and inside corners.
9. Include an existing Unity JSON fixture.
10. Repeat the Unity status check at delivery.

## 2 · Rust terrain core
1. Validate project dimensions and pixel buffers.
2. Normalize eight neighbor masks into 47 connections.
3. Offer four-way and disconnected brushes.
4. Select stable fill and background variants.
5. Render a generated surface from a seed.
6. Support 8, 16, 24, 32, 48 and 64 px.
7. Shape terrain around a single source tile.
8. Add platformer caps, sides and ledges.
9. Render isometric diamonds.
10. Generate shared previews and packed atlases.

## 3 · Desktop shell
1. Launch a native Tauri window.
2. Bundle the frontend for offline use.
3. Keep project identity visible.
4. Provide native open and save dialogs.
5. Reflow at compact widths.
6. Add named tools and keyboard focus.
7. Provide undo, redo and shortcut keys.
8. Respect reduced motion and pause.
9. Surface actionable failures and progress.
10. Highlight controls in guided lessons.

## 4 · Classic, Advanced and Workshop
1. Switch workspaces on one document.
2. Browse terrain with pixel thumbnails.
3. Change hue and brightness live.
4. Adjust saturation and contrast.
5. Preview palette changes.
6. Set edge depth and outline.
7. Control speckles and shading.
8. Roll repeatable seeds.
9. Compare saved and working versions.
10. Save and reuse looks locally.

## 5 · Paint, animation and rules
1. Paint and erase a map.
2. Resize and reset layouts.
3. Draw a source tile in color.
4. Import a PNG.
5. Toggle and preview connection rules.
6. Scrub a frame timeline.
7. Set frame count, fps and ping-pong.
8. Randomize starting frames per cell.
9. Vary speed deterministically by cell.
10. Preview actual placement and atlas cells.

## 6 · Project files and migration
1. Use a portable versioned .tilekin file.
2. Store source art inline.
3. Reopen all project settings.
4. Write via a temporary file.
5. Recover the latest local draft.
6. Store named snapshots in SQLite.
7. Import Unity blueprint JSON.
8. Preserve the original migration data.
9. Report conversion limits before use.
10. Reject invalid and future schemas.

## 7 · Unity, Godot and GameMaker
1. Export one interoperable atlas and manifest.
2. Generate a standalone Unity editor importer.
3. Generate paintable animated rule tiles.
4. Build a Unity palette prefab.
5. Reimport without replacing stable Unity assets.
6. Create a Godot TileSet.
7. Add Godot terrain and frame data.
8. Include an example Godot map.
9. Reserve GameMaker’s empty first cell.
10. Supply GameMaker auto-tile mapping and playback code.

## 8 · Seven other targets and exchange
1. Provide an Unreal Paper 2D sheet and map.
2. Generate a Defold tile source and tilemap.
3. Load Tiled JSON with Phaser.
4. Supply Construct 3 grid and event data.
5. Prepare a GDevelop external map.
6. Pack RPG Maker MZ B and A sheets.
7. Ship a Bevy Rust example.
8. Offer PNG, Tiled, GIF, Aseprite and loose sprites.
9. Batch targets into separate folders and refresh on save.
10. Provide an exporter extension contract and example.

## 9 · Automation and AI
1. Generate offline prompt proposals.
2. Support an explicit Codex CLI request.
3. Limit model output to validated settings.
4. Preview changes before applying.
5. Expose a headless renderer and export command.
6. Bind an opt-in loopback API.
7. Check authorization and request bounds.
8. Implement MCP initialization and discovery.
9. Offer project proposal, checks and previews as tools.
10. Document client setup and verify requests.

## 10 · Release checks
1. Run Rust formatting, tests and lint.
2. Build the production frontend and executable.
3. Exercise map editing and project round trips.
4. Exercise all ten output paths.
5. Parse maps, frames and image metadata independently.
6. Run available engine import checks and record missing hosts.
7. Test responsive layouts and keyboard operation.
8. Package the Mac app and disk image.
9. Configure Windows and Linux build jobs.
10. Deliver sources, launch guide and known gaps.
