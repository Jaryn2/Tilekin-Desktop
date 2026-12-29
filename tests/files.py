import pathlib,sys,struct,json,subprocess,tempfile
from PIL import Image
import pytiled_parser
exe=sys.argv[1]
with tempfile.TemporaryDirectory() as folder:
 d=pathlib.Path(folder)
 p=d/'test.tilekin'
 p.write_bytes(subprocess.check_output([exe,'default']))
 subprocess.run([exe,'export',p,d],check=True)
 assert len([a for a in d.iterdir() if a.is_dir()])==11
 for m in d.glob('*/Map.json'):
  doc=json.loads(m.read_text())
  atlas=Image.open(m.parent/'Atlas.png')
  assert atlas.size==(128,512)
  assert all(1<=v<=64 for v in doc['layers'][0]['data'])
  assert len(doc['tilesets'][0]['tiles'])==64
  meta=json.loads((m.parent/'Terrain.json').read_text())
  assert len(meta['lookup'])==256 and len(meta['ids'])==108
  assert len(set(meta['offsets']))>1 and len(set(meta['speeds']))>1
  assert all(5.27<=s<=6.73 for s in meta['speeds'])
 u=d/'Universal'
 m=pytiled_parser.parse_map(u/'Map.tmj')
 assert m.map_size==(12,9)
 for i in range(64):
  anim=m.tilesets[1].tiles[i].animation
  assert [f.tile_id for f in anim]==[i+x*64 for x in range(4)]
  assert all(f.duration==167 for f in anim)
 assert len(list((u/'Tiles').glob('*.png')))==256
 assert Image.open(u/'Atlas.gif').n_frames==4
 ase=(u/'Tiles.aseprite').read_bytes()
 assert struct.unpack_from('<IHHHHH',ase)==(len(ase),0xa5e0,4,128,128,32)
 pos=128
 for i in range(4):
  length,magic,count=struct.unpack_from('<IHH',ase,pos)
  assert magic==0xf1fa
  start=pos+16
  for j in range(count):
   length2,kind=struct.unpack_from('<IH',ase,start)
   if kind==0x2005:assert ase[start+26:start+length2]==atlas.crop((0,128*i,128,128*(i+1))).tobytes()
   start+=length2
  assert start==pos+length
  pos+=length
 assert pos==len(ase)
 for folder,name,n,size in [('GameMaker','Tiles.png',16,(128,528)),('RPGMaker','Terrain_B.png',48,(768,768))]:
  im=Image.open(d/folder/name);assert im.size==size and im.crop((0,0,n,n)).getbbox() is None
 item=json.loads(p.read_text());item.update(frames=2,ping=True,seed=4294967295,view='iso',preset=12)
 p.write_text(json.dumps(item))
 subprocess.run([exe,'render',p,d/'again.png'],check=True)
 assert Image.open(d/'again.png').size==(128,256)
 print('Files passed')
