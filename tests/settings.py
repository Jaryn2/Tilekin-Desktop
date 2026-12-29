"""Paired render probes on materials which exercise the corresponding renderer branch."""
import copy, json, subprocess, sys, base64, io
from pathlib import Path
from PIL import Image
from advanced import call, app

def start(i=0): return call('advanced',kind='preset',index=i)
def design(p): return p['studio']['work']['advanced']
def part(p,i): return design(p)['parts'][i]
def picture(p,**kw):
    data=call('preview',project=p,**kw)
    return Image.open(io.BytesIO(base64.b64decode(data['image']))).convert("RGBA").tobytes()
def patch(p,i,**values):
    q=copy.deepcopy(p)
    (design(q) if i=='set' else design(q)[i] if isinstance(i,str) else part(q,i)).update(values)
    return q
checks=0
failed=[]
def test(p,i,**fields):
    global checks
    ref=picture(p)
    for k,v in fields.items():
        q=patch(p,i,**{k:v})
        if picture(q)==ref: failed.append((i,k))
        checks+=1
base=start()
test(base,0,visible=False,cycles=0,choice=12)
test(base,1,opacity=22,seed=777,flat=True,brightness=45,temperature=55,contrast=50,hue=90,saturation=-90,colors=[0xff0000]*6)
test(patch(base,2,choice=1),2,density=100,grain=100,smooth=91,grass=9,cluster=6,noise=11,cracks=88,wear=90)
test(patch(base,1,choice=24),2,stone=3,shape=100,gap=2)
test(patch(base,1,choice=108),2,brickW=3,brickH=2)
test(patch(base,3,choice=2),3,radius=7,sharpness=2,erosion=80,width=5,tint=85)
test(base,4,width=5,roughness=95)
test(start(2),5,width=2,choice=4)
test(patch(base,8,visible=False),6,strength=12,angle=65,softness=94,width=5)
test(patch(base,8,visible=False),7,strength=12,angle=195,softness=94,width=5)
test(base,8,internalLines=True,width=4)
motif=patch(base,9,density=100,count=4,scale=27,choice=6,spacing=1)
test(motif,9,scale=80,spacing=8,rotation=55,variation=95,flip=True,placement=2,density=29,count=1,travelX=8,travelY=8)
test(patch(base,10,visible=True),10,blend=2,density=93,cluster=5)
test(base,'set',seamless=False,temperature=-70,limit=5,darkness=40,direction=90,amplitude=7,effect=33)
test(start(3),'set',elevation=4)
test(patch(base,'tools',second=24), 'tools',mix=60,detail=8,gust=True)
test(patch(start(2),'relief',enabled=True,light=30,biome=3,blend=15),'relief',turf=99,snow=83,weathering=58,light=96,azimuth=23,depth=6,blend=85,biome=12,ramps=True)
art={'size':16,'pixels':[i*30007 if i%4 else -1 for i in range(256)],'cell':-1,'frame':-1,'name':'Test'}
test(base,1,art=art,mask=art)
source=patch(patch(base,1,art=art), 'single',enabled=True)
design(source)["parts"]=design(source)["parts"][:2]
test(source,'single',style=2,outer=8,inner=6,inset=3,thickness=6,angle=32,relief=10,fringe=97,exactColors=True)
test(source,1,tint=88,flip=True)
for i in range(8): assert picture(call('advanced',kind='template',index=i))
assert picture(call('advanced',kind='blank'))
for i in (8,16,24,32,48,64):
    assert len(picture(dict(base,size=i)))==4*64*i*i*base['frames']
for kw in ('season','light'):
    assert len({picture(base,**{kw:i}) for i in range(4)})==4
for i,t in enumerate(json.loads(Path("ui/library.json").read_text())['sets']):
    p=json.loads(subprocess.check_output([app,'default']))
    p.update(preset=i,seed=72+i*37,frames=t['frames'])
    assert picture(p)==picture(call('advanced',kind='convert',project=p)),i
print(checks,"settings checked, unchanged:",failed,flush=True)
assert not failed
assert len({picture(dict(patch(base,'set',effect=i),frames=7)) for i in range(42)})==42
print("42 motion variants, 6 sizes, 4 seasons, 4 phases, blank, 8 templates and 12 Classic conversions passed")
