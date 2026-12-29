"""Build a disposable four-frame export with repeatable engine probes."""
import json
from pathlib import Path
import subprocess
import sys

exe, folder = sys.argv[1:]
dest = Path(folder)
dest.mkdir(parents=True, exist_ok=False)
src = dest / 'test.tilekin'
doc = json.loads(subprocess.check_output([exe, 'default']))
doc.update(size=48, frames=4, ping=False)
doc['studio']['effects'].update(delay=6, playChance=55, active=92)
src.write_text(json.dumps(doc))
subprocess.run([exe, 'export', src, dest], check=True)
data = json.loads((dest / 'Defold/Terrain.json').read_text())
assert data['timeline'] == [0, 1, 2, 3] and max(data['pauses']) > 0
assert min(data['speeds']) == 0 and max(data['speeds']) > 0
for path, probe in [('Bevy/src/main.rs', 'bevy.rs'), ('Defold/motion.script', 'defold.lua')]:
    with (dest / path).open('a') as stream:
        stream.write('\n' + Path(__file__).with_name(probe).read_text())

demo = dest / 'Defold'
(demo / 'input').mkdir()
(demo / 'input/game.input_binding').touch()
(demo / 'game.project').write_text("""[project]
title = Studio Test
[bootstrap]
main_collection = /main.collectionc
""")
(demo / 'main.collection').write_text("""name: "main"
instances {
 id: "demo"
 prototype: "/demo.go"
}
""")
(demo / 'demo.go').write_text("""components {
 id: "terrain"
 component: "/terrain.tilemap"
}
components {
 id: "motion"
 component: "/motion.script"
}
""")
