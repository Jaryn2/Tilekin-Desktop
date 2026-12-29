# Tilekin Studio 0.2.0 preview

This is the separate Rust desktop app. Your Unity package stays in its own project. You can design tiles, paint maps and export without installing Unity.

## Try Tidepool Trail

1. On Apple Silicon, open the disk image. Copy Tilekin Studio to a separate folder if you want to keep version 0.1.0 installed. Eject the disk image and open the copy. The preview is locally signed and has no Apple notarization.
2. Use **File → Open** and select **Tidepool Trail.tilekin**. The source archive also contains it under Samples. Save a copy before experimenting.
3. Choose **Workshop → Junctions**. The first brush paints water, the second sand and the third grass. Select a brush and click squares on the test grid. Try **Play foam**. Change the material pair to see which edge you're editing.
4. Choose **Animation**. Move a frame and change its hold. Turn on directional flow and try a negative horizontal phase. Return to the map to see adjacent tiles start on different frames. A timing test shows the effect across several cells.
5. In **Workshop → Playtest**, click Restart, then use the arrow keys. Try a platformer in Shape and press Space to jump. Changes during a test disappear when you leave it.
6. Open **Export**. Choose Unity or another target and an empty folder. See each target's README for engine-specific steps.

**Project safety** · Desktop 0.2 opens older projects as copies. Choose a new filename when saving. Version 0.1 cannot read schema 2 projects. The first launch copies the old draft and named versions into Studio2.sqlite3. The previous database stays in place. Normal saves keep a previous copy next to the project. Use **Versions** for named checkpoints. The automatic draft covers one open project.

## Find a tool

Classic, Advanced, Draw, Workshop and AI use the same working document. In Workshop, search for a setting, star frequently used sections or press ⌘K on Mac and Ctrl+K elsewhere. The book opens 28 guided lessons.

| Goal | Steps |
| --- | --- |
| Start with a biome | Open **Browse 26 biomes** or **Workshop → Collection**. Choose from 104 starting sheets. Each biome also has 37 matching sets. Batch export creates editable projects and PNGs in a fresh folder. Individual cell edits stay in the original project. |
| Generate a set from one tile | Choose a size before drawing or importing a PNG in **Draw**. Set inner and outer corners, edge treatment, depth and color constraints. Existing 0.1 source projects can keep their previous edges until you opt in. |
| Change the style | **Styles** lets you edit a contour, inks, patterns and masks. Use Import style and Export style for Tilekin style JSON. **Materials** supports layer order, blend modes, opacity, thickness, motion, locks and local reuse. **Color** can extract inks and constrain the palette. |
| Make a platformer | Enable Platformer in **Shape**. Try a thin ledge before adding vines and roots. Adjust taper, slope, wall inks, underside and ladders. Check collision defaults in **Physics** and per-piece overrides in **Pixels**. |
| Edit individual tiles | In **Pixels**, select a cell and frame. Use the pencil, fill, selection, stamp, symmetry and onion skin tools. A lock captures every existing frame. Unlock retains pixels. Restore generated clears the override for the selected frame or every frame when enabled. |
| Build an animation | Add up to 16 frames, reorder, duplicate, blank or delete them. Adjust holds, reverse, ping-pong, end pause, speed variation, loop chance and flow. **Save tile GIF** exports the selected cell. |
| Place variations and rules | **Variations** controls weights and patch size. **Rules** supports four or eight neighbors, custom priorities, fallback, fixed fills, still output and collider overrides. The first matching rule wins. Check all 256 neighborhood patterns. Choose Off in Advanced to omit the rule brush. |
| Add materials and weather | **Transitions** colors an exposed edge. **Junctions** defines up to eight different surfaces and 28 pairings for a separate test grid and Unity brushes. **Environment** adds seasonal looks, precipitation, particles, corruption and growth. Footprints and ripples appear during Playtest. |
| Review and share | **Quality** helps inspect empty cells and seams. **Library** keeps notes and local styles. Use **Versions** for undo history, checkpoints and comparisons. Choose the hollow sheet in Workshop → Export for a spatial layout. Engine exports retain compact cell indices. |
| Customize the workspace | **Settings** includes two themes, interface size, accent and a search shortcut. The desktop window resizes down to 680 × 560. |

## Use the Unity export

Install Unity's 2D Tilemap tools. Copy one export into Assets. Select Terrain.json and open **Assets → Tilekin Desktop**.

- **Build palette from Terrain.json** creates Studio Palette.prefab, 64 individual tiles and a connected terrain brush at grid position (0, 2). Enabled rules add a brush at (2, 2). Junction brushes appear on row 4. Brush and individual tiles can animate in the scene. Rebuild after updating exported files.
- **Build standard static palette** creates an independent Standard Tiles folder using built-in Tile assets and a texture copy. Keep that folder to use static tiles without Tilekin scripts.
- **Append to selected palette** requires Terrain.json and an existing palette prefab in another folder with the same grid layout. Back up the palette first. The action adds a copy below the occupied rows. Repeating it adds another copy. Keep the source assets.
- Keep one copy of the generated scripts in a Unity project. For additional sets, copy their data and textures into separate folders. Avoid duplicating the C# types.

## Local automation

The AI tab works offline with preset keywords. Codex CLI proposals are optional. Compare before applying. To connect an MCP client, open **AI → Connect → Start local session**. Copy only the configuration block your client expects. Treat the temporary key as private. Share a copy explicitly. Private notes and the original Unity JSON are stripped. The shared design and art may reach the chosen client or provider.

Suggestions and export requests start disabled. Enable only what you want. Review suggestions locally. Export requests require approval and a local folder choice. Stop and clear revokes the connection. Shared copies are limited to 2 MB and 16 per session. The standalone MCP process provides ten tools. A connected session adds list, create, request_export and status.

## What still differs from Unity

- Captured catalog sheets reproduce the original base art at 16 px. The Rust renderer uses its own editing and resampling algorithms. It does not recreate all the original procedural recipes or guarantee identical results after a style, projection or size change.
- Unity blueprint JSON import translates supported fields and retains the original JSON. Review artwork, rules, masks and colliders. Unity object references, full project round trips, editor extensions, runtime weather and season controllers, contact events and detailed physics still need work. The playtest is a simplified simulation.
- The Junctions grid and map are separate. Unity gets live transition brushes. Other engines get the preview image and transition data for integration. The ten engine adapters vary in native animation, rule and physics support. Universal is an additional interchange folder.
- This Mac preview does not update the existing Windows and Linux installers.

## Verification

The release build passed 17 Rust tests plus the separate live MCP loopback test. The latter created a copy, proposed a change, rendered an image, requested a Unity export and checked pending status. The signed-in Codex CLI test was skipped. The mount check verified the disk image and ad-hoc signature. File, protocol, UI and adapter tests ran against the executable from the mounted image. Browser automation used the compiled interface and Rust renders with simulated system dialogs. It exercised all 28 lesson entries and seven widths across light and dark Workshop views. Native dialogs and a full manual desktop session remain unverified.

The catalog check decoded 1,066 sheets and compared every pixel of the 104 default starting sheets. All eleven export folders were generated. Two Unity sample designs rendered from JSON. Unity 6000.7.1f1 batch tests checked palette creation, repeat import, stable brush identity, adjacency, animations, delays, static tiles, append, custom rules, colliders and transition pixels. A second test compared all 12,544 first-frame pixels of the Tidepool Trail junction grid. Other engines and Unity 6000.3 were not run for this preview.
