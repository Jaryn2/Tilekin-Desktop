# Tilekin Studio Desktop · 0.6 engineering preview

[Open the offline demo](index.html) · [Architecture SVG](architecture.svg) · [200 criteria](../../ENGINEERING-PLAN.md) · [Measurements](bench.json) · [Plugin guide](../../examples/plugins/README.md)

Save the HTML file and open it locally to try the generators. It embeds the same TypeScript algorithms used in the app. It makes no network requests.

![Desktop architecture](architecture.svg)

## First five minutes

1. Save an existing project under a new name or open **Samples/Clover Cay.tilekin**. Open **Tools** in the header. Press **⌘ K** or **Ctrl K** from the editor to search for “wfc”, “compare”, “rules” or “gpu”.
2. In **Terrain solver**, keep the two corner locks. Change the seed and scrub the replay. Switch on **Preview with current tiles** before applying. To test an impossible coastline, paint water directly beside locked land.
3. In **Connected worlds**, try a dungeon or raise sea level. Check the path from the first site to the last. Save a JSON plan to keep heights, roads and terrain types. Both generators work on up to 40 × 40 cells. **Apply map** replaces the test area, treating water as empty and all other classes as occupied.
4. In **Material graph**, select a ramp and change its colors. The links show which outputs feed the selected node. Save the graph or apply a node before changing tools. Applying replaces the source and active recipe and stores the graph in the project. Save a project file to keep the result.
5. Use **Project health** and **Seam repair** to review edge pairs. Intentional outlines can also trigger warnings. Blending writes per-frame tile overrides wherever those tiles appear. Check **Visual history** to compare the first atlas frame at equal resolution. Jumping closes the panel and keeps redo until another edit.
6. In **Branches**, commit an initial checkpoint, branch from it and make an edit. Commit again, select the original branch, check it out and make another edit. Select the incoming revision, choose a side for any conflict, then merge. Branches live in the app’s IndexedDB under the project name. Use distinct names for unrelated projects. Branch history stays on this device.
7. Use **Export inspector** to compare engine limits, timing and output files. **Simulator** estimates playback on a rectangular grid. Test engine-specific projections, physics, autotiling and timing in the target engine.
8. In **Workspace**, adjust layout, contrast, text size, motion and color vision previews. Save a named layout. The preview filters affect the interface only. Hover or focus the question marks on supported sliders for before-and-after examples. Pin an example to keep it open.

## Share one test map

After `npm ci`, run `npm run relay` from the Desktop repository. Open two editors with matching map dimensions. In **Tools → Shared map**, create a room and share the key privately. The other editor joins with that key. Toggle cells with the mouse or use the arrow keys and Enter. **Apply local copy** updates only your current project. Save before closing.

The relay listens on 127.0.0.1 port 43721. Use a trusted tunnel to reach it from another machine. Anyone who can reach the relay and has the key can edit. The relay accepts up to eight editors per room. The last client leaving starts a 60-second expiry timer. Closing the tool disconnects it. Restarting the relay loses all rooms. This is a prototype for trusted peers.

```mermaid
sequenceDiagram
    participant A as Editor A
    participant R as Loopback relay
    participant B as Editor B
    A->>R: Create room with key, dimensions and grid
    B->>R: Join with key and dimensions
    R-->>B: Yjs state and state vector
    par Independent edits
        A->>R: Change cell 12
    and
        B->>R: Change cell 28
    end
    R-->>A: Forward B's update
    R-->>B: Forward A's update
    A->>A: Apply local copy and save project
```

## Engineering decisions

- **Terrain constraints.** Each cell stores a three-bit domain. The solver chooses the lowest weighted entropy, propagates allowed neighbors and rolls back a trail of changes on contradiction. The replay shows final decisions. Seven nonempty masks let it precompute entropy for each solve. The grid cap and a 400,000-step propagation limit keep contradictory layouts bounded.
- **World connectivity.** A binary heap drives four-neighbor A* with Manhattan distance and positive entry costs. Roads can bridge water. An independent route search then treats all remaining water as impassable.
- **Render reuse.** The most recent ungraded atlas and its canonical key share a 48 MiB limit. Changing map occupancy can reuse the atlas. Manual edits apply to a copy. Repair mode includes edits in the source key. Stale pending previews are replaced and late results are ignored. Native jobs already running finish normally.
- **Merge policy.** Walk parent links for a shared ancestor, recursively compare object fields and merge independent same-size cell edits. Other conflicting arrays stay together. Validate the resolved document before writing a two-parent snapshot.
- **Plugin isolation.** The host runs local Wasm pixel functions with explicit memory and execution limits. [Example modules and ABI](../../examples/plugins/README.md) describe the inputs and outputs.

```mermaid
flowchart LR
    A[Project] --> B{Base key matches?}
    B -->|Yes| C[Reuse immutable atlas]
    B -->|No| D[Classic renderer or Advanced sidecar]
    D --> C
    C --> E[Copy and apply tile overrides]
    E --> F{Finish enabled?}
    F -->|No| G[Output atlas]
    F -->|CPU| H[Parallel CPU]
    F -->|GPU| I[WGSL compute]
    I -->|Unavailable| H
    H --> G
    I --> G
```

## Measurements

The [raw measurements](bench.json) include one CPU and one GPU run for each size on the same Apple M5 machine. Each run includes a warm-up followed by five timed color passes. GPU times include transfers and readback. The benchmark checks warm-up pixel equality. It excludes source generation, file encoding, image display and shader startup.

| Tile size | Frames | Decoded atlas | CPU median | GPU median |
| --- | ---: | ---: | ---: | ---: |
| 16 px | 4 | 0.25 MiB | 0.237 ms | 1.707 ms |
| 32 px | 8 | 2 MiB | 1.055 ms | 2.125 ms |
| 64 px | 16 | 16 MiB | 7.599 ms | 8.784 ms |

The CPU won all three measurements. GPU processing is opt-in for the final color pass. Measure your own project in **Tools → Performance**. The next optimization to evaluate is reusing GPU buffers across passes.

## Verification scope

The [engineering plan](../../ENGINEERING-PLAN.md) numbers 200 implementation criteria. The following checks exercise representative combinations. They do not independently certify all 200 behaviors.

| Criteria | Evidence |
| --- | --- |
| 01, 07, 14 | Native tests for overrides and alpha, three benchmark sizes, CPU/GPU comparisons, dashboard smoke test |
| 02, 08 | 200 pinned WFC seeds and 200 connected worlds, blocked routes, contradictions, backtracking, tile preview |
| 03, 05, 06 | Both seam orientations, transparency, threshold and immutability, graph round trip, cycles, Wasm examples and limits |
| 04, 09, 13, 19 | Two concurrent editors, three-way merge, visual history navigation and split view |
| 10, 12, 18, 20 | All ten adapter folders plus Universal, deliberately broken fixture, representative inspector, health and timing checks |
| 11, 15, 16, 17 | Keyboard command search, layout save and restore, 13 tools at 320, 680 and 1,280 px, automated axe checks at 1,280 px |

The browser harness uses real Rust RPC for rendering, validation, plugins and benchmarks. It substitutes native dialogs and persistence for project files. It uses real IndexedDB for branches. Browser checks do not establish screen-reader usability or visual parity in every system webview. Native checks included Mac installation media, 1,066 reference sheets, 717 layer choices, 90 Advanced settings and 44 Workshop pairs. GDevelop and RPG Maker MV runtime probes supplement file checks. See the [release verification report](../../VERIFICATION.md) for the Windows, Linux and Mac installer checks. The development tests above exclude other native engine editors, a hosted multiuser service and Apple notarization.

## Reproduce from the repository root

Use the [Desktop build prerequisites](../../README.md). Set STUDIO to the compiled executable, CHROME to your Chrome path and use an empty destination for the fixture. The Python reference tests require Pillow and pytiled-parser.

```sh
npm ci
npm run build
cargo build --release --locked
export STUDIO="$PWD/target/release/tilekin-studio"
cargo test --release --locked
cargo test --release --locked mcp_loopback -- --ignored
cargo clippy --release --locked --all-targets -- -D warnings
python3 scripts/checklist.py --check
python3 scripts/roadmap.py --check
node tests/algorithms.mjs
node tests/ui.mjs
node tests/tools.mjs
python3 tests/advanced.py "$STUDIO" --all
python3 tests/options.py "$STUDIO"
python3 tests/engineering.py "$STUDIO"
python3 tests/settings.py "$STUDIO"
python3 tests/workshop.py "$STUDIO"
python3 tests/engines/fixture.py "$STUDIO" target/engine-test
node tests/adapters.mjs target/engine-test
node scripts/validate.mjs target/engine-test
python3 scripts/benchmark.py "$STUDIO" > target/my-benchmark.json
node scripts/portfolio.mjs
node tests/portfolio.mjs
```

The offline demo uses the checked-in measurement file. When replacing it, update the machine label and table here too. CI runs the plan check and algorithm suite on all three desktop runners. The Mac fixture job checks exported files.
