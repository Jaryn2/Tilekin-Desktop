# Tilekin Studio 0.3.0 for Apple Silicon

The Rust desktop preview works without Unity. Keep your previous app in a separate folder and close it before testing this one. Open the DMG, copy Tilekin Studio to a separate folder, eject the disk image and open the copy. The preview is ad-hoc signed and has no Apple notarization. Check for **0.3 preview** in the footer.

## Start with the two editors

1. Choose **Classic** and pick Clover Cay at the upper left. Choose a starting set to replace the base artwork of a recovered project. Save a copy first if you want to keep the original.
2. Select **Surface**, then try Cobble. Select **Edge** and try Stone kerb. Choose **Accent** and raise Accents %. Choose **Base** and try Lava.
3. Select one of the six color stops in a layer. Use Darkness to adjust just that layer or select All layers to recolor the whole set. A dye swatch replaces its six stops. Reset color clears that selection's overrides.
4. Switch to **Advanced → Layers**. The same map, settings and undo history stay in place. The padlock protects material choice and color stops. Roll chooses another material. Scroll down to add and reorder extra layers.
5. For a platformer, change **Game type** below the map to **Platformer**. Advanced opens Setup, where you can set the wall color, slope, ledge thickness, vines, ladder and collision settings. In Classic scroll down to Platformer.
6. Try **Motion** for frame timing, holds, playback and masks. Try **Pixels** for individual atlas cells and **Build** for export settings. Choose **Setup** for project name, physics and variation weights. Use the book icon for searchable tutorials and guided paths.
7. Use **File → Save As** to preserve an editable copy. Files saved by this preview use schema 3. Old projects open as copies and the first launch copies available earlier history into Studio3.sqlite3. Avoid opening one project in two versions at once.

A drawn source, imported sequence or a Workshop biome uses its own base artwork. Those projects show source and extra layer controls. Choose one of the 12 starting sets to enter the four-channel Classic editor. Preset changes keep map cells, extra layers and hand edits. Undo restores the previous base.

## Try a sample

- **Ember Quay.tilekin** opens a customized four-layer Classic design. Try toggling the Base, recoloring the Surface and switching to Advanced.
- **Lantern Marsh.tilekin** opens a procedural water design. Inspect keyframes in Workshop → Motion, then try the time cycle, polygon and damage controls in Simulation and Playtest. The project also has a Canvas bookmark.
- **Tidepool Trail.tilekin** demonstrates three-surface painting in Workshop → Junctions.
- **Clover Cay.tilekin** exercises an earlier file format. A fresh project starts with the same visual theme.

## Exchange and asset packs

Open **Workshop → Exchange → Import a pack** and select Lantern Marsh.tilepack. Search for marsh, favorite the result and review the project before applying. Applying edits the current document. Undo restores your previous work. Removing a library item leaves its original file intact.

**Keep current design** installs a copy into the local SQLite library. **Create shareable copy** writes a .tilepack for you to distribute yourself. No artwork is uploaded. The copy excludes project notes, bookmarks and retained Unity source JSON. The editable art, map, name and pack metadata are included. Review these before sharing.

**Pack builder** writes PNG art, a contact sheet, license text, terrain metadata and a file manifest. Choose whether to include the editable pack and four lighting textures. Use a new folder for each delivery. The local Exchange library imports the editable .tilepack, not the preview image.

## Export and sync

**Build set** opens the target picker. Ten engines and Universal are available. **Unity palette** preselects Unity. After choosing a parent folder, open **Workshop → Live sync**. Try Refresh now before starting automatic updates. Change the delay to control how soon updates follow an edit. Pause before switching destinations. A running write finishes. Failed writes pause sync.

For Unity, install 2D Sprite and 2D Tilemap, then place the generated Unity folder under Assets. Keep only one set of generated C# scripts per game. Select Terrain.json and choose **Assets → Tilekin Desktop → Build palette from Terrain.json**. To refresh the palette automatically, enable **Automatically rebuild this export** for that file in the same menu each editor session. Keep your own scripts and art outside generated paths.

For contact, first enable **Play on contact** in Motion. Add StudioWorld to the painted Tilemap and assign its exported brush. Assign an actor transform at the character’s foot position or call Step with a cell coordinate. Game code can call Hit and Repair. For custom physics, use a TilemapCollider2D with the sprite collider setting. Character controls and game-specific interactions remain part of your game.

**Unity transfer** is a separate workflow for the Tilekin Unity editor. Open Editable.json to change compatible layers. Pixel copy.json freezes the rendered frames, with partial transparency reduced to a cutout. Source.tilekin is the complete original Desktop document and contains private notes. The Unity design map is resampled to 12 × 9. Keep Source.tilekin as your master.

## Verification and boundaries

The release build passed 26 Rust tests and a separate MCP loopback test. Browser tests exercised the real Rust renderer with simulated native dialogs and library/sync calls. They covered the four base layers, mode switching, seven Advanced tabs, six tile sizes, all 42 individual tutorial destinations, the guided water path and responsive layouts. Rust tests exercised SQLite installation, favorites, review and removal. Delivery checks covered all seven delivery formats, reopening a clean pack, incremental export, lighting and variation controls. File checks covered 11 output targets. REST and local MCP passed. An online Codex request was not run.

The Unity 6000.7.1f1 checks used disposable projects. They covered palette reimport, tile adjacency, per-cell animation, static palettes, appending, transition pixels, opt-in refresh, contact, two hits and repair, day and season changes and a polygon read after a restart. The custom Classic example matched all four frames in both transfer modes. For Tidepool Trail and Lantern Marsh, the editable reconstructions differed while the pixel copies matched all four frames. Prefer Pixel copy for visual fidelity.

The full Advanced renderer and every engine’s runtime are still separate implementations. Native dialog interaction, fresh-machine installation, Unity 6000.3 and current Windows and Linux packages remain unverified. See FEATURES.md for the complete inventory and open checks.
