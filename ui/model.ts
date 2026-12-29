import { invoke } from "@tauri-apps/api/core";
export type Project = {
  schema: number;
  name: string;
  preset: number;
  size: number;
  seed: number;
  view: string;
  w: number;
  h: number;
  cells: boolean[];
  hue: number;
  brightness: number;
  saturation: number;
  contrast: number;
  grain: number;
  rim: number;
  outline: number;
  shadow: number;
  rules: number;
  frames: number;
  fps: number;
  ping: boolean;
  random: boolean;
  spread: number;
  source: number[];
  ink: number;
  ground: number;
  transparent: boolean;
  legacy: unknown;
};
export type Preview = {
  image: string;
  ids: number[];
  timeline: number[];
  lookup: number[];
};
export type Version = { id: number; label: string };
export const api = <T = unknown>(op: string, args: object = {}) =>
  invoke<T>("action", { op, args });
export const color = (n: number) => "#" + n.toString(16).padStart(6, "0");
export const engines = [
  [
    "Unity",
    "Tile Palette, animated rule brush and importer",
    "Rebuild the palette after syncing. Keep one copy of the scripts.",
  ],
  [
    "Godot",
    "TileSet, terrain data and sample layer",
    "Native random starts. Variable speed needs script logic.",
  ],
  [
    "GameMaker",
    "Sprite sheet, mask table and GML",
    "Configure a Tile Set and call the helper from Step.",
  ],
  [
    "Unreal",
    "Paper 2D texture and CSV grid",
    "Static tiles. Create the Tile Set inside Unreal.",
  ],
  [
    "Defold",
    "Tile source, map and Lua playback",
    "Place at project root or edit resource paths.",
  ],
  [
    "Phaser",
    "Tiled JSON and animated scene",
    "Register the included module with Phaser.",
  ],
  [
    "Construct",
    "Atlas and JavaScript playback",
    "Create a Tilemap named Terrain and add the script.",
  ],
  [
    "GDevelop",
    "Static and animated Tiled maps",
    "Use the static map if animations are unsupported.",
  ],
  [
    "RPGMaker",
    "MZ B, A1, A2 and A5 sheets",
    "48 px. Check quadrant joins in MZ. A1 uses three steps.",
  ],
  [
    "Bevy",
    "Runnable Rust example",
    "Bevy 0.16.1 with per-cell playback on a rectangular grid.",
  ],
  [
    "Universal",
    "Tiled map, GIF, Aseprite and loose tiles",
    "Includes all original atlas frames and timing data.",
  ],
];
export const title = (s: string) =>
  ({
    RPGMaker: "RPG Maker MZ",
    Construct: "Construct 3",
    Unreal: "Unreal Engine",
  })[s] || s;
export const lessons = [
  [
    "Start here",
    "Classic",
    "terrain",
    "Pick a terrain. Your painted layout stays in place.",
  ],
  [
    "Shape the map",
    "Classic",
    "brush",
    "Choose the pencil or eraser, then paint on the map. Use arrows and Space on a focused canvas.",
  ],
  [
    "Draw one tile",
    "Draw",
    "art",
    "Draw on the small grid or import a PNG. The map rebuilds its edges as you work.",
  ],
  [
    "Rule tiles",
    "Advanced",
    "rules",
    "Compare eight neighbors with four. Paint an inside corner to see the difference.",
  ],
  [
    "Platforms",
    "Advanced",
    "view",
    "Choose Platformer and paint a horizontal ledge. Adjust the wall color below.",
  ],
  [
    "Workshop",
    "Workshop",
    "tools",
    "Move the edge sliders and compare the live result. Try a seed roll to change variants.",
  ],
  [
    "Animation",
    "Advanced",
    "motion",
    "Choose at least two frames and press Play. Vary speed and starting frames independently.",
  ],
  [
    "AI proposals",
    "AI",
    "prompt",
    "Describe a change and preview a copy. Apply it only if you like the result.",
  ],
  [
    "Save a version",
    "Classic",
    "versions",
    "Save a named snapshot to compare or reuse a look later.",
  ],
  [
    "Unity palette",
    "Classic",
    "export",
    "Choose Unity in Export. In Unity select Terrain.json and choose Assets → Tilekin Desktop → Build palette.",
  ],
];
