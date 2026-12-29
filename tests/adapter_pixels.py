"""Check exported adapter layouts without a proprietary engine installation."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
from PIL import Image
import pytiled_parser

def load(path):
    with Image.open(path) as im:
        return im.convert('RGBA')

def cell(sheet, index, size):
    cols = sheet.width // size
    x, y = index % cols * size, index // cols * size
    return sheet.crop((x, y, x+size, y+size))

def equal(a,b):
    assert a.size == b.size and a.tobytes() == b.tobytes()

def check(out, n, frames):
    atlas=load(out/'GameMaker/Atlas.png')
    gamemaker=load(out/'GameMaker/Tiles.png')
    assert gamemaker.size == (8*n,(frames*8+1)*n)
    assert cell(gamemaker,0,n).getbbox() is None
    for i in range(64*frames):
        equal(cell(gamemaker,i+1,n),cell(atlas,i,n))
    first=atlas.crop((0,0,n*8,n*8))
    equal(load(out/'Unreal/Paper2D.png'),first)
    terrain=json.loads((out/'GDevelop/Terrain.json').read_text())
    tiled=pytiled_parser.parse_map(out/'GDevelop/Static.json')
    ids=[k-1 for row in tiled.layers[0].data for k in row]
    assert ids==terrain['ids']
    assert tiled.tilesets[1].tile_width==n
    paper=pytiled_parser.parse_map(out/'Unreal/Paper2D.json')
    assert paper.layers[0].data==tiled.layers[0].data
    assert paper.tilesets[1].tile_count==64 and paper.tilesets[1].image.name=='Paper2D.png'
    if len(sys.argv)>2:
        # A real Tiled import, rendered independently of the parser checks.
        output=out/'raster.png'
        subprocess.run([sys.argv[2],out/'Unreal/Paper2D.json',output],check=True)
        expected=Image.new('RGBA',(terrain['w']*n,terrain['h']*n))
        for j,k in enumerate(ids):
            expected.paste(cell(first,k,n),(j%terrain['w']*n,j//terrain['w']*n))
        equal(load(output),expected)
    sheet=load(out/'GDevelop/Animated.png')
    animated=pytiled_parser.parse_map(out/'GDevelop/Animated.json')
    steps=len(terrain['timeline'])
    assert sheet.size==(n*steps,64*n)
    assert [k for row in animated.layers[0].data for k in row]==[1+i*steps for i in ids]
    for k in range(64):
        for j,f in enumerate(terrain['timeline']):
            equal(cell(sheet,k*steps+j,n),cell(atlas,k+64*f,n))
    rpg=out/'RPGMaker'
    equal(load(rpg/'Terrain_A5.png').crop((0,0,384,384)),first.resize((384,384),Image.Resampling.NEAREST))
    normal=load(rpg/'Terrain_B.png')
    assert normal.size==(768,768) and cell(normal,0,48).getbbox() is None
    assert normal.crop((384,0,768,768)).getbbox() is None
    for i in range(64):
        equal(cell(normal.crop((0,0,384,768)),i+1,48),cell(atlas,i,n).resize((48,48),Image.Resampling.NEAREST))
    for sheet,steps in [('A1',3),('A2',1)]:
        auto=load(rpg/f'Terrain_{sheet}.png')
        assert auto.size==(768,576)
        for step in range(steps):
            for j,mask in enumerate((255,85,28,112,7,193)):
                k=terrain['automatic'][mask]+(step%frames)*64
                equal(cell(auto,step*2+j%2+16*(j//2),48),
                      cell(atlas,k,n).resize((48,48),Image.Resampling.NEAREST))
    print(f'{n}px, {frames} frames passed')

with tempfile.TemporaryDirectory() as folder:
    tmp=Path(folder)
    doc=json.loads(Path('Samples/Clover Cay.tilekin').read_text())
    for n,frames in [(8,1),(16,4),(24,2),(32,8),(48,3),(64,16)]:
        doc.update(size=n,frames=frames,rules=8,ping=frames==3)
        doc.setdefault("studio",{}).update(holds=[1,2,3] if frames==3 else [])
        src=tmp/'adapter.tilekin'
        src.write_text(json.dumps(doc))
        dest=tmp/str(n)
        subprocess.run([sys.argv[1],'export',src,dest,'GameMaker','RPGMaker','Unreal','GDevelop'],check=True)
        check(dest,n,frames)
    # Re-exporting a very long sequence must replace any prior animated assets.
    doc.update(ping=True)
    doc['studio']['holds']=[8]*16
    src.write_text(json.dumps(doc))
    subprocess.run([sys.argv[1],'export',src,dest,'GDevelop'],check=True)
    assert '8192' in (dest/'GDevelop/README.txt').read_text()
    assert load(dest/'GDevelop/Animated.png').size==(64,4096)
    assert json.loads((dest/'GDevelop/Animated.json').read_text())['tilesets'][0]['columns']==1
