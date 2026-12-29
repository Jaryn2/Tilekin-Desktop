# Repeating the export checks

Run from the Desktop repository root after building the app and installing the development dependencies in [the main guide](../../README.md). Set `STUDIO` to the built executable and `CHROME` to the Chrome executable. Use a new directory for the fixture. It appends test code to the exported Bevy and Defold examples. The Defold probe exits after it reads the tile indices.

```sh
python3 -m pip install Pillow pytiled-parser
python3 tests/engines/fixture.py "$STUDIO" QA
python3 tests/adapter_pixels.py "$STUDIO"
node tests/adapters.mjs QA
```

The first script exports a 48 px, four-frame project with pauses, variable speeds and inactive tiles. The pixel test generates its own projects at six sizes. It covers the GameMaker blank cell, both RPG Maker B banks, autotile source positions, the Unreal sheet and Tiled map, GDevelop cell IDs, a ping-pong sequence with holds and the oversized sheet fallback. The JavaScript test checks 256 GameMaker masks, grid IDs and the Construct project script against a simulated Tilemap. See the [Construct Tilemap interface](https://www.construct.net/en/make-games/manuals/construct-3/scripting/scripting-reference/plugin-interfaces/tilemap).

## Optional engine and tool checks

These checks use local installations. The repository does not include engine binaries. Pass absolute paths for the tools below.

```sh
python3 tests/adapter_pixels.py "$STUDIO" "$TMXRASTERIZER"
node tests/adapters.mjs QA "$GML_SYNTAX"
node tests/engines/render.mjs QA "$GDJS_RUNTIME" "$MV_JS"
node tests/phaser.mjs "$PHASER_JS" QA/Phaser
cargo test --manifest-path QA/Bevy/Cargo.toml playback
```

- `TMXRASTERIZER` is the executable from [Tiled 1.12.2](https://github.com/mapeditor/tiled/releases/tag/v1.12.2). It renders Paper2D.json at all six sizes. The script compares every pixel with the expected grid. Unreal import still needs its own test.
- `GML_SYNTAX` points to a local installation of [@bscotch/gml-syntax 1.1.1](https://www.npmjs.com/package/@bscotch/gml-syntax/v/1.1.1). For example, install it with `npm install --prefix QA/tools @bscotch/gml-syntax@1.1.1` and pass `QA/tools/node_modules/@bscotch/gml-syntax`. This checks syntax only.
- `GDJS_RUNTIME` is the GDJS/Runtime directory in [GDevelop 5.7.290](https://github.com/4ian/GDevelop/releases/tag/v5.7.290). The test loads its TileMapHelper, Pixi and tilemap plugin in Chrome with WebGL. It compares the complete static map, each tick of Animated.json and the loop boundary to a separately assembled reference. The test advances the renderer clock directly.
- `MV_JS` is the js directory in [RPG Maker MV CoreScript](https://github.com/rpgtkoolmv/corescript/tree/182e31449707ba7e406db0485c44c2a9d11e2dcd). The canvas test draws B IDs 1–64, the blank ID, 64 A5 IDs and all 48 shapes of the first A1 and A2 groups. It checks the A1 return frame and detects motion. MZ and visual seam quality need separate review. Pass a dash for either runtime directory to skip just that integration.
- `PHASER_JS` points to Phaser 3.90's dist/phaser.js. The scene runs in Chrome. The Bevy 0.16.1 test runs the Update system in a headless App with a controlled clock and two sprites. Both verify the sequence 1, 2, 3, 0, 0, 0, 1, 2 and a frozen neighbor.

For Defold 1.14.2 open QA/Defold/game.project and build and run. Expect `DEFOLD_PLAYBACK_OK` in the console before exit. The test reads both cells back using tilemap.get_tile. To reproduce the local Mac bundle check, set BOB to the absolute path to bob.jar and use Defold's supported JDK.

```sh
cd QA/Defold
java -jar "$BOB" --platform arm64-macos --variant debug --bundle-output ../bundle build bundle
cd ../bundle
codesign --force --sign - "Studio Test.app"
"Studio Test.app/Contents/MacOS/StudioTest"
```

For Godot 4.4.1, copy the contents of QA/Godot and tests/check.gd to the root of an empty Godot project. Run `godot --headless --import` followed by `godot --headless --quit-after 3 -s check.gd` in the project directory and check for `GODOT_STUDIO_OK`.
