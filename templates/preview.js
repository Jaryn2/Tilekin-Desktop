// Phaser scene factory. Serve the export over HTTP with a local copy of Phaser.
export default class TerrainScene extends Phaser.Scene {
  preload() {
    this.load.image("Atlas", "Atlas.png");
    this.load.tilemapTiledJSON("level", "Map.json");
    this.load.json("details", "Terrain.json");
  }
  create() {
    const d = this.cache.json.get("details");
    const map = this.make.tilemap({ key: "level" });
    const layer = map.createLayer(
      "Terrain",
      map.addTilesetImage("Atlas", "Atlas"),
      0,
      0,
    );
    layer.forEachTile((t) => {
      const i = t.x + d.w * t.y;
      t.properties.motion = {
        base: d.ids[i] + 1,
        offset: d.offsets[i],
        fps: d.speeds[i],
      };
    });
    this.layer = layer;
    this.dataSet = d;
  }
  update(ms) {
    const seq = this.dataSet.timeline;
    this.layer.forEachTile((t) => {
      const m = t.properties.motion;
      t.index =
        m.base +
        64 * seq[Math.floor((ms * m.fps) / 1000 + m.offset) % seq.length];
    });
  }
}
