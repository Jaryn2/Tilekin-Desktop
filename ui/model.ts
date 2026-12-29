import { invoke } from "@tauri-apps/api/core";
export type Project = {
  schema: number;
  studio: import("./studio").Studio;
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
  timing: { offsets: number[]; pauses: number[]; speeds: number[] };
  image: string;
  ids: number[];
  timeline: number[];
  lookup: number[];
  hollow: number[];
  coverage: { overlap: number[]; gaps: number[]; hits: number[] };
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
  [
    "Blend layers",
    "Workshop",
    "studio-Materials",
    "Add a texture, change its blend mode and move it above the surface.",
  ],
  [
    "Shape ledges",
    "Workshop",
    "studio-Shape",
    "Choose Platformer, then change the rise and thickness.",
  ],
  [
    "Add texture",
    "Workshop",
    "studio-Details",
    "Raise Highlights and Detail depth to scatter speckles.",
  ],
  [
    "Limit colors",
    "Workshop",
    "studio-Color",
    "Set Channel levels to four or extract a palette.",
  ],
  [
    "Weight fills",
    "Workshop",
    "studio-Variations",
    "Raise one weight and compare a filled map.",
  ],
  [
    "Paint transitions",
    "Workshop",
    "studio-Transitions",
    "Choose a border, then adjust width and strength.",
  ],
  [
    "Edit the loop",
    "Workshop",
    "studio-Animation",
    "Select a frame, set its hold and move it earlier in the loop.",
  ],
  [
    "Weather",
    "Workshop",
    "studio-Environment",
    "Increase Snow or Rain. Use several frames for movement.",
  ],
  [
    "Edit one piece",
    "Workshop",
    "studio-Pixels",
    "Choose an atlas cell, draw and lock it to protect that tile.",
  ],
  [
    "Test collisions",
    "Workshop",
    "studio-Physics",
    "Choose a collider and adjust movement before opening Playtest.",
  ],
  [
    "Hollow sheet",
    "Workshop",
    "studio-Export",
    "Switch to Hollow and save a PNG. The compact engine IDs stay intact.",
  ],
  [
    "Keep a style",
    "Workshop",
    "studio-Library",
    "Save a style to reuse its colors and materials on another map.",
  ],
  [
    "Rule priorities",
    "Workshop",
    "studio-Rules",
    "Add a rule, cycle neighbor requirements and inspect conflicts.",
  ],
  [
    "Browse a biome",
    "Workshop",
    "studio-Collection",
    "Pick a biome. Use Presets for a complete terrain or Kit for matching sets.",
  ],
  [
    "Mix two surfaces",
    "Workshop",
    "studio-Junctions",
    "Capture your fill, then add a second surface. Pick Foam and paint the grid.",
  ],
  [
    "Share a look",
    "Workshop",
    "studio-Styles",
    "Pick a style, edit its patterns and choose Export style to reuse it.",
  ],
  [
    "Run a playtest",
    "Workshop",
    "studio-Playtest",
    "Restart, then use arrow keys to move. Platform maps use Space to jump.",
  ],
  [
    "Check seams",
    "Workshop",
    "studio-Quality",
    "Review fill seams on frame one and try the repair toggle.",
  ],
];
