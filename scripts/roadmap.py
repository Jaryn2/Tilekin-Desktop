"""Generate the Desktop work plan. Each row lists distinct acceptance criteria."""
from pathlib import Path
import sys
rows = """
Atlas compute|render.rs|Adapter discovery;Device reuse;GPU dispatch;Exposure;Contrast;Posterization;Monochrome mix;Alpha preservation;Parallel CPU fallback;CPU and GPU pixel parity
Wave Function Collapse|generate.ts|Deterministic seed;Weighted options;Adjacency toggles;Locked cells;Minimum entropy choice;Constraint propagation;Backtracking;Contradiction message;Step replay;Apply to project
Seam repair|pixels.ts|Horizontal joins;Vertical joins;Transparency check;Color distance;Sensitivity control;Worst joins first;Side by side preview;Mismatch overlay;Average edge repair;Undo repair
Live collaboration|room.tsx|Loopback WebSocket relay;Private room key;Join by key;Shared Yjs grid;Independent edits converge;Late join sync;Connected peer count;Reconnect;Dimension guard;Commit local copy
Material graph|graph.ts|Value noise;Cellular noise;Color ramp;Blend;Edge mask;Input wiring;Cycle detection;Per-node swatches;Save and reload graph;Use as tile
Plugin SDK|plugins.rs|Wasm binaries;Text modules;Pixel generator;Pixel filter;Custom byte exporter;No host imports;Memory cap;Instruction budget;Preview before apply;Example modules
Incremental rendering|render.rs|Bounded cache;Project fingerprint;Map-independent atlas;Frame and season keys;Raw atlas reuse;Dirty tile detection;Tile reuse;Clear cache;Hit counters;Cancel queued previews and discard late results
Connected worlds|generate.ts|Seeded heights;Water line;Biome bands;Mountain peaks;River course;Settlement spacing;Weighted A star roads;Connected rooms;Reachable objective;Route visualization
Project branches|versions.tsx|Named branches;Persistent browser storage;Immutable commits;Parent links;Checkout;Common ancestor;Three-way merge;Conflict choices;Field diff;Merge commit
Adapter validation|checks.ts|Ten engine profiles;Tile dimensions;Timeline bounds;File presence;Atlas metadata;GID ranges;Animation bounds;Machine-readable report;Batch runner;CI fixtures
Command palette|palette.tsx|Command shortcut;Find by text;Multiword filter;Workshop navigation;Advanced tabs;Project actions;Arrow keys;Enter to run;Recent actions;No result guidance
Export inspector|inspect.tsx|Engine chooser;Feature matrix;Output files;Static fallback;Playback limits;Size budget;Installation instructions;Target warnings;One-click fixes;Send to Export
Visual comparison|versions.tsx|Select baseline;Drag wipe;Keyboard fine adjustment;Side labels;Split percentage;Difference mask;Changed pixel count;Synchronized zoom;Swap sides;Reset view
Rendering dashboard|render.tsx|Preview duration;CPU timings;GPU timings when available;Atlas dimensions;Decoded memory;GPU buffer estimate;Cache occupancy;Hit ratio;Repeatable samples;Download measurements
Interactive hints|hints.tsx|Focus trigger;Pointer trigger;Before example;After example;Value guidance;Live miniature;Pause control;Static reduced motion;Pin example;Dismiss
Workspace layout|workspace.tsx|Left dock;Right dock;Panel width;Collapse navigation;Collapse controls;Keyboard resizing;Save preset;Load preset;Restore defaults;Narrow reflow
Accessibility|workspace.tsx|High contrast;Text scaling;Protan preview;Deutan preview;Tritan preview;Grayscale preview;Reduced motion;Keyboard controls;Visible focus;Status announcements
Project health|checks.ts|Native validation;Source dimensions;Map shape;Animation data;Rule gaps;Rule overlaps;Unused rules;Transparent pieces;Seam warnings;Jump to repair
Visual history|versions.tsx|Past states;Current state;Redo states;Map thumbnails;Change labels;Select state;Compare state;Jump backward;Jump forward;Preserve redo on jump
Export simulator|inspect.tsx|Map view;Atlas view;Engine selection;Shared timing;Per-cell offsets;Static frame;Loop pauses;Frame stepping;Playback controls;Zoom
""".strip().splitlines()
def build():
    assert len(rows)==20
    out=['# Desktop engineering plan','', 'The first ten sections cover engineering work. The last ten cover everyday editing. Each acceptance criterion describes a behavior to check. See [verification](docs/engineering/README.md) for coverage and limits.','']
    for i,row in enumerate(rows):
        title,path,tasks=row.split('|')
        tasks=tasks.split(';')
        assert len(set(tasks))==10
        path=('src/' if path.endswith('.rs') else 'ui/tools/')+path
        if '--check' in sys.argv: assert Path(path).is_file(),path
        paths={1:['src/finish.wgsl'],2:['ui/tools/create.tsx'],3:['ui/tools/create.tsx'],4:['scripts/relay.mjs'],5:['ui/tools/create.tsx'],6:['examples/plugins/README.md','ui/tools/create.tsx'],7:['ui/studio.ts'],8:['ui/tools/create.tsx'],9:['ui/tools/merge.ts'],10:['scripts/validate.mjs','ui/tools/profiles.json'],11:['ui/main.tsx'],12:['ui/tools/checks.ts'],14:['src/render.rs'],15:['ui/maker.tsx'],16:['ui/tools/tools.css'],17:['ui/tools/tools.css'],18:['ui/tools/inspect.tsx'],19:['ui/main.tsx'],20:['ui/tools/checks.ts']}.get(i+1,[])
        if '--check' in sys.argv: assert all(Path(t).is_file() for t in paths)
        related=' · '.join(f'[{Path(t).name}]({t})' for t in paths)
        out.extend([f'## {i+1}. [{title}]({path})','',*([related,''] if related else []),*[f'- **{i+1:02}.{n+1:02}** {item}' for n,item in enumerate(tasks)],''])
    return '\n'.join(out)
target=Path('ENGINEERING-PLAN.md')
if '--check' in sys.argv: assert target.read_text()==build()
else: target.write_text(build())
print('20 sections, 200 acceptance criteria')
