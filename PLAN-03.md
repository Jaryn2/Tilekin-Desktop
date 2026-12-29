# Desktop 0.3 implementation plan

Work stays in Tilekin Desktop. The Unity 8.1 editor repository is a read-only reference.

1. Compare authoring and runtime features. Track the fifteen known gaps and ten additions in each of the ten new areas. Keep the inventory in ui/features.json and the permanent acceptance checklist in FEATURES.md.
2. Extend the Rust project format, migrate old files, isolate recovery, protect existing exports and preserve edits across size changes.
3. Implement terrain recipes, layer operations, color adjustments, masks, sequences, keyframes, climate, damage, polygon physics and Unity data exchange.
4. Implement the world, canvas, buildings, lighting, reference and variation tools with reusable previews. Connect them to exports.
5. Add local pack creation, collection management and controlled sync. Keep public distribution separate.
6. Add searchable guidance, test rendering and persistence, check the packaged app and import into a disposable Unity project. Record partial and unverified behavior alongside the checks.
