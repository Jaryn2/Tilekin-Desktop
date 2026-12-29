"""Create a new export for ClimateTest.Run in a disposable Unity project."""
import json,sys,subprocess,tempfile
from pathlib import Path
app,dest=sys.argv[1:3]
p=json.loads(Path("Samples/Willow Inlet.tilekin").read_text())
p.update(frames=2)
s=p['studio']
w=s['work']
w['stamp']=[100]*256
s["edits"]={"1":[-1 if i==119 else 100 for i in range(256)]}
w['values'].update(split=1,seasonArt=1,seasons=1,clock=1,dayLength=60,trace=1)
s['effects'].update(active=0,destructible=1)
w['advanced'].update(randomFill=False)
with tempfile.TemporaryDirectory() as root:
    project=Path(root)/"Climate.tilekin"
    project.write_text(json.dumps(p))
    subprocess.run([app,"export",project,dest,"Unity"],check=True)
