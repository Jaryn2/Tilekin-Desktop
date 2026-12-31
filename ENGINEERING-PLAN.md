# Desktop engineering plan

The first ten sections cover engineering work. The last ten cover everyday editing. Each acceptance criterion describes a behavior to check. See [verification](docs/engineering/README.md) for coverage and limits.

## 1. [Atlas compute](src/render.rs)

[finish.wgsl](src/finish.wgsl)

- **01.01** Adapter discovery
- **01.02** Device reuse
- **01.03** GPU dispatch
- **01.04** Exposure
- **01.05** Contrast
- **01.06** Posterization
- **01.07** Monochrome mix
- **01.08** Alpha preservation
- **01.09** Parallel CPU fallback
- **01.10** CPU and GPU pixel parity

## 2. [Wave Function Collapse](ui/tools/generate.ts)

[create.tsx](ui/tools/create.tsx)

- **02.01** Deterministic seed
- **02.02** Weighted options
- **02.03** Adjacency toggles
- **02.04** Locked cells
- **02.05** Minimum entropy choice
- **02.06** Constraint propagation
- **02.07** Backtracking
- **02.08** Contradiction message
- **02.09** Step replay
- **02.10** Apply to project

## 3. [Seam repair](ui/tools/pixels.ts)

[create.tsx](ui/tools/create.tsx)

- **03.01** Horizontal joins
- **03.02** Vertical joins
- **03.03** Transparency check
- **03.04** Color distance
- **03.05** Sensitivity control
- **03.06** Worst joins first
- **03.07** Side by side preview
- **03.08** Mismatch overlay
- **03.09** Average edge repair
- **03.10** Undo repair

## 4. [Live collaboration](ui/tools/room.tsx)

[relay.mjs](scripts/relay.mjs)

- **04.01** Loopback WebSocket relay
- **04.02** Private room key
- **04.03** Join by key
- **04.04** Shared Yjs grid
- **04.05** Independent edits converge
- **04.06** Late join sync
- **04.07** Connected peer count
- **04.08** Reconnect
- **04.09** Dimension guard
- **04.10** Commit local copy

## 5. [Material graph](ui/tools/graph.ts)

[create.tsx](ui/tools/create.tsx)

- **05.01** Value noise
- **05.02** Cellular noise
- **05.03** Color ramp
- **05.04** Blend
- **05.05** Edge mask
- **05.06** Input wiring
- **05.07** Cycle detection
- **05.08** Per-node swatches
- **05.09** Save and reload graph
- **05.10** Use as tile

## 6. [Plugin SDK](src/plugins.rs)

[README.md](examples/plugins/README.md) · [create.tsx](ui/tools/create.tsx)

- **06.01** Wasm binaries
- **06.02** Text modules
- **06.03** Pixel generator
- **06.04** Pixel filter
- **06.05** Custom byte exporter
- **06.06** No host imports
- **06.07** Memory cap
- **06.08** Instruction budget
- **06.09** Preview before apply
- **06.10** Example modules

## 7. [Incremental rendering](src/render.rs)

[studio.ts](ui/studio.ts)

- **07.01** Bounded cache
- **07.02** Project fingerprint
- **07.03** Map-independent atlas
- **07.04** Frame and season keys
- **07.05** Raw atlas reuse
- **07.06** Dirty tile detection
- **07.07** Tile reuse
- **07.08** Clear cache
- **07.09** Hit counters
- **07.10** Cancel queued previews and discard late results

## 8. [Connected worlds](ui/tools/generate.ts)

[create.tsx](ui/tools/create.tsx)

- **08.01** Seeded heights
- **08.02** Water line
- **08.03** Biome bands
- **08.04** Mountain peaks
- **08.05** River course
- **08.06** Settlement spacing
- **08.07** Weighted A star roads
- **08.08** Connected rooms
- **08.09** Reachable objective
- **08.10** Route visualization

## 9. [Project branches](ui/tools/versions.tsx)

[merge.ts](ui/tools/merge.ts)

- **09.01** Named branches
- **09.02** Persistent browser storage
- **09.03** Immutable commits
- **09.04** Parent links
- **09.05** Checkout
- **09.06** Common ancestor
- **09.07** Three-way merge
- **09.08** Conflict choices
- **09.09** Field diff
- **09.10** Merge commit

## 10. [Adapter validation](ui/tools/checks.ts)

[validate.mjs](scripts/validate.mjs) · [profiles.json](ui/tools/profiles.json)

- **10.01** Ten engine profiles
- **10.02** Tile dimensions
- **10.03** Timeline bounds
- **10.04** File presence
- **10.05** Atlas metadata
- **10.06** GID ranges
- **10.07** Animation bounds
- **10.08** Machine-readable report
- **10.09** Batch runner
- **10.10** CI fixtures

## 11. [Command palette](ui/tools/palette.tsx)

[main.tsx](ui/main.tsx)

- **11.01** Command shortcut
- **11.02** Find by text
- **11.03** Multiword filter
- **11.04** Workshop navigation
- **11.05** Advanced tabs
- **11.06** Project actions
- **11.07** Arrow keys
- **11.08** Enter to run
- **11.09** Recent actions
- **11.10** No result guidance

## 12. [Export inspector](ui/tools/inspect.tsx)

[checks.ts](ui/tools/checks.ts)

- **12.01** Engine chooser
- **12.02** Feature matrix
- **12.03** Output files
- **12.04** Static fallback
- **12.05** Playback limits
- **12.06** Size budget
- **12.07** Installation instructions
- **12.08** Target warnings
- **12.09** One-click fixes
- **12.10** Send to Export

## 13. [Visual comparison](ui/tools/versions.tsx)

- **13.01** Select baseline
- **13.02** Drag wipe
- **13.03** Keyboard fine adjustment
- **13.04** Side labels
- **13.05** Split percentage
- **13.06** Difference mask
- **13.07** Changed pixel count
- **13.08** Synchronized zoom
- **13.09** Swap sides
- **13.10** Reset view

## 14. [Rendering dashboard](ui/tools/render.tsx)

[render.rs](src/render.rs)

- **14.01** Preview duration
- **14.02** CPU timings
- **14.03** GPU timings when available
- **14.04** Atlas dimensions
- **14.05** Decoded memory
- **14.06** GPU buffer estimate
- **14.07** Cache occupancy
- **14.08** Hit ratio
- **14.09** Repeatable samples
- **14.10** Download measurements

## 15. [Interactive hints](ui/tools/hints.tsx)

[maker.tsx](ui/maker.tsx)

- **15.01** Focus trigger
- **15.02** Pointer trigger
- **15.03** Before example
- **15.04** After example
- **15.05** Value guidance
- **15.06** Live miniature
- **15.07** Pause control
- **15.08** Static reduced motion
- **15.09** Pin example
- **15.10** Dismiss

## 16. [Workspace layout](ui/tools/workspace.tsx)

[tools.css](ui/tools/tools.css)

- **16.01** Left dock
- **16.02** Right dock
- **16.03** Panel width
- **16.04** Collapse navigation
- **16.05** Collapse controls
- **16.06** Keyboard resizing
- **16.07** Save preset
- **16.08** Load preset
- **16.09** Restore defaults
- **16.10** Narrow reflow

## 17. [Accessibility](ui/tools/workspace.tsx)

[tools.css](ui/tools/tools.css)

- **17.01** High contrast
- **17.02** Text scaling
- **17.03** Protan preview
- **17.04** Deutan preview
- **17.05** Tritan preview
- **17.06** Grayscale preview
- **17.07** Reduced motion
- **17.08** Keyboard controls
- **17.09** Visible focus
- **17.10** Status announcements

## 18. [Project health](ui/tools/checks.ts)

[inspect.tsx](ui/tools/inspect.tsx)

- **18.01** Native validation
- **18.02** Source dimensions
- **18.03** Map shape
- **18.04** Animation data
- **18.05** Rule gaps
- **18.06** Rule overlaps
- **18.07** Unused rules
- **18.08** Transparent pieces
- **18.09** Seam warnings
- **18.10** Jump to repair

## 19. [Visual history](ui/tools/versions.tsx)

[main.tsx](ui/main.tsx)

- **19.01** Past states
- **19.02** Current state
- **19.03** Redo states
- **19.04** Map thumbnails
- **19.05** Change labels
- **19.06** Select state
- **19.07** Compare state
- **19.08** Jump backward
- **19.09** Jump forward
- **19.10** Preserve redo on jump

## 20. [Export simulator](ui/tools/inspect.tsx)

[checks.ts](ui/tools/checks.ts)

- **20.01** Map view
- **20.02** Atlas view
- **20.03** Engine selection
- **20.04** Shared timing
- **20.05** Per-cell offsets
- **20.06** Static frame
- **20.07** Loop pauses
- **20.08** Frame stepping
- **20.09** Playback controls
- **20.10** Zoom
