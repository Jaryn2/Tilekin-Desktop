"""Run the Willow Inlet round trip locally or verify a Unity ImportTest.Run capture."""
from pathlib import Path
import json, subprocess, sys, tempfile
from PIL import Image
from advanced import app,call

def run(*args):
    subprocess.run([app,*args],check=True)

def image(path):
    with Image.open(path) as img: return img.convert("RGBA").tobytes()

with tempfile.TemporaryDirectory() as root:
    root=Path(root)
    sample=Path('Samples/Willow Inlet.tilekin')
    current=json.loads(sample.read_text())
    run('render',sample,root/'reference.png')
    ref=image(root/'reference.png')
    run('deliver',sample,'unity',root/'transfer')
    for name in ('Editable','Pixel copy'):
        run('render',root/'transfer'/(name+'.json'),root/(name+'.png'))
        assert image(root/(name+'.png'))==ref,name
        if len(sys.argv)>2:
            assert (Path(sys.argv[2])/(name+'.rgba')).read_bytes()==ref,name
    current["studio"]["work"]["advanced"]["ppu"]=24
    current["studio"]["edits"]["46"]=[0x123456]*256
    current["studio"]["locked"]=[46]
    draft=root/'changed.tilekin'
    draft.write_text(json.dumps(current))
    run("render",draft,root/"changed.png")
    with Image.open(root/"changed.png") as sheet:
        assert sheet.getpixel((96,80))[:3]==(18,52,86)
    run('export',draft,root/'engines')
    meta=json.loads((root/'engines/Unity/Terrain.json').read_text())
    assert meta["ppu"]==24 and meta['frames']==7
    sheets=list((root/'engines').glob('*/Atlas.png'))
    assert len(sheets)==11
    assert all(image(f)==image(root/'changed.png') for f in sheets)
    print('Willow Inlet passed editable and pixel copy round trips, locked pixels, PPU and 11 export sheets')
