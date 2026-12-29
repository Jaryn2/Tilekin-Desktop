"""Reopen both design bundles, then apply each real style to a known starting design."""
from advanced import call
from pathlib import Path
import json
folder=Path("Samples/First Terrain")
base=call("advanced",kind="preset",index=0)
seen=set()
designs=0
for file in folder.glob("*.json"):
    d=json.loads(file.read_text(encoding="utf-8-sig"))
    if 'style' in d:
        base['studio']['look']=d['style']
        seen.add(call("preview",project=base)['image'])
    else:
        assert call("preview",project=d)['image'],file
        designs+=1
assert designs==2 and len(seen)==7,(designs,len(seen))
print("First Terrain passed both designs and seven distinct style renders")
