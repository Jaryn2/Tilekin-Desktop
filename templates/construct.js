// Import Terrain.json into Project Files. Name the Tilemap object Terrain.
// Configure the Tilemap with Atlas.png, matching tile size, zero spacing.
runOnStartup(async (runtime) => {
  const path = await runtime.assets.getProjectFileUrl("Terrain.json");
  const d = await (await fetch(path)).json();
  runtime.addEventListener("tick", () => {
    const map = runtime.objects.Terrain.getFirstInstance();
    if (!map) return;
    d.ids.forEach((k, i) => {
      const length = d.timeline.length;
      const pos =
        Math.floor(runtime.gameTime * d.speeds[i]) % (length + d.pauses[i]);
      const f = (Math.min(pos, length - 1) + d.offsets[i]) % length;
      map.setTileAt(i % d.w, Math.floor(i / d.w), k + 64 * d.timeline[f]);
    });
  });
});
