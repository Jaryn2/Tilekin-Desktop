"""Run against a compiled Studio binary, with Pillow installed. No external services."""
from pathlib import Path
import base64
import io
import json
import subprocess
import sys
import tempfile

from PIL import Image

binary = sys.argv[1]
sample = Path(__file__).resolve().parents[1] / "Samples" / "Lantern Marsh.tilekin"
project = json.loads(sample.read_text())
settings = project['studio']['work']['values']

def call(*args, **kwargs):
    return subprocess.check_output([binary, *args], **kwargs)

def rpc(op, **args):
    return json.loads(call("rpc", input=json.dumps(dict(op=op, args=args)).encode()))

def preview(op, **values):
    p = json.loads(sample.read_text())
    p['studio']['work']['values'].update(values)
    return rpc(op, project=p)

def decode(data):
    return Image.open(io.BytesIO(base64.b64decode(data)))

def test_world():
    baseline = preview("region")
    assert baseline == preview("region")
    grid = baseline["map"]
    assert sum(grid["counts"]) == len(grid["cells"]) == grid["size"]**2
    assert grid["cells"][528] == 9
    for field, value in dict(worldSeed=455, island=1, sea=95, biome=1, summit=40,
                             river=15, roads=0, continent=49, towns=0, roadGap=21).items():
        assert grid["cells"] != preview("region", **{field:value})["map"]["cells"], field
    for span in [8,96]:
        distant = preview("region", cx=-16000000, cy=16000000, span=span)["map"]
        assert distant["origin"] == [-16000000-span//2,16000000-span//2]
        assert len(distant["cells"]) == span**2
    facade = preview("building")
    assert facade == preview("building")
    assert decode(facade).getchannel("A").getextrema() == (0,255)
    assert decode(preview("building",houseWidth=16,floors=12)).size == (256,224)
    for field,value in dict(houseSeed=20,roof=1,roofInk=0xe22f33,facade=2,windowGap=2,lit=0,door=0).items():
        assert facade != preview("building", **{field:value}), field
    print("World, coordinates and buildings passed")

def test_art():
    ref = rpc("reference",size=4,pixels=[-1,0,0,0xffffff]*4,count=2)
    assert ref["primary"] == 0 and ref["palette"] == [0,0xffffff]
    assert ref["contrast"]>0 and ref["edges"]>0
    imgs = preview("lights")["images"]
    assert len(set(imgs)) == 4
    for key,val,idx in [("normal",1,1),("height",40,0),("cutoff",10,2),("invert",1,1)]:
        assert imgs[idx] != preview("lights",**{key:val})["images"][idx]
    looks = preview("batch",count=5)
    assert looks == preview("batch",count=5) and len(looks)==5
    assert looks != preview("batch",count=5,batchSeed=15)
    assert len(set(row['image'] for row in looks))>1
    for row in preview("batch",count=36,keepColor=1,keepSeed=1,grainRange=0):
        for k in ['grain','brightness','hue','seed']:
            assert row[k] == project[k]
    for key,field in [('grainRange','grain'),('lightRange','brightness'),('hueRange','hue')]:
        assert all(r[field]==project[field] for r in preview("batch",**{key:0}))
    print("Sampling, light maps and variation locks passed")

def test_files(root):
    for kind in ("share","pack","variants","world","building","lights","unity"):
        out=root/kind
        call("deliver",sample,kind,out)
        manifest=json.loads((out/'Manifest.json').read_text())
        for f in manifest["files"]:
            assert (out/f["file"]).stat().st_size==f["bytes"]>0
    pack=root/'pack'
    shared=pack/'Tilekin.tilepack'
    assert shared.read_bytes()==(root/'share'/'Tilekin.tilepack').read_bytes()
    review=json.loads(shared.read_text())
    assert not review['legacy'] and not review['studio']['notes'] and not review['studio']['work']['bookmarks']
    assert review['studio']['work']['meta']==project['studio']['work']['meta']
    assert (pack/'License.txt').read_text()==project['studio']['work']['meta']['license']
    call("render",shared,root/'again.png')
    assert (root/'again.png').read_bytes()==(pack/'Atlas.png').read_bytes()
    for name in ['Height','Normal','Occlusion','Emission']:
        assert (pack/(name+'.png')).read_bytes()==(root/'lights'/(name+'.png')).read_bytes()
    assert len(list((root/'variants').glob('*.tilekin')))==12
    call("render",root/'variants/Look-02.tilekin',root/'again.png')
    assert (root/'again.png').read_bytes()==(root/'variants/Look-02.png').read_bytes()
    assert json.loads((root/'world/Region.json').read_text())==preview("region")["map"]
    # 0.3 projects acquire the optional procedural stack on their first 0.4 save.
    expected=json.loads(json.dumps(project))
    expected['studio']['work'].setdefault('advanced',None)
    assert json.loads((root/'unity/Source.tilekin').read_text())==expected
    for name in ['Editable','Pixel copy']:
        call("render",root/'unity'/(name+'.json'),root/(name+'.png'))
    engine=root/'engine'
    call('export',sample,engine,'Unity')
    sentinel=engine/'Unity/StudioSync.json'
    revision=sentinel.read_bytes()
    original={p:p.stat().st_mtime_ns for p in (engine/'Unity').rglob('*') if p.is_file()}
    call('export',sample,engine,'Unity')
    assert all(p.stat().st_mtime_ns==t for p,t in original.items())
    changed=root/'changed.tilekin'
    changed.write_text(json.dumps({**project,"fps":9}))
    call('export',changed,engine,'Unity')
    assert sentinel.read_bytes()!=revision
    atlas=engine/'Unity/Atlas.png'
    assert original[atlas]==atlas.stat().st_mtime_ns
    print("All deliveries, clean pack reimport and incremental sync passed")

test_world()
test_art()
with tempfile.TemporaryDirectory() as temp:
    test_files(Path(temp))
