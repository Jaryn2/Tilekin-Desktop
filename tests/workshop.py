"""Exercise every Workshop range/toggle. Generate the compact in-app examples from real RPC renders."""
import base64,io,json,re,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image,ImageChops
from advanced import app,call
root=Path(__file__).resolve().parents[1]
fields=(root/'ui/studio.ts').read_text().split('export const settings:')[1].split('};')[0]
fields=re.findall(r'\[\s*"(\w+)",\s*"([^"]+)",\s*(-?\d+),\s*(\d+),',fields)
assert len(fields)==44,len(fields)
deps={'roots':dict(thickness=6),'vines':dict(thickness=6),'rungGap':dict(ladder=1),'depth':dict(dots=100),'replace':dict(tolerance=100),'tolerance':dict(replace=1),'border':dict(mix=90),'mix':dict(border=5),'density':dict(ambient=2),'wind':dict(rain=100),'diagonal':dict(patch=3),'separate':dict(patch=3)}
highs=dict(slope=60,thickness=6,levels=3,patch=4,rungGap=8,overhang=3,underside=3,wallWidth=3,block=4,border=6)
runtime=['footprints','ripples','movement','friction','oneWay','destructible','damageStages','damage']
variants=['patch','offset','separate','diagonal']
def sample(k,i,val):
    p=call('advanced',kind='preset',index=2 if i<12 else 0)
    p.update(frames=3,size=16,w=16,h=12,cells=[True]*192,view='platform' if i<12 else 'terrain')
    s=p['studio']
    s['work']['advanced']['randomFill']=True
    s['effects']=dict(tint=0x8049cb,to=0xf223c2,**{'from':0x76bd4b},**deps.get(k,{}))
    s['effects'][k]=val
    if k in runtime:
        with tempfile.TemporaryDirectory() as tmp:
            src=Path(tmp)/'input.tilekin'
            src.write_text(json.dumps(p))
            subprocess.run([app,'export',src,Path(tmp)/'out','Unity'],check=True)
            return json.loads((Path(tmp)/'out/Unity/Terrain.json').read_text())['world'][k]
    res=call('preview',project=p)
    if k in variants:
        im=Image.new('RGB',(16,12))
        im.putdata([int(['536081','f2c472','78be90','428f83','974756','cc8161','7296e3','ab87c6','96dfe7','48546a'][j%10],16) for j in res['ids']])
        return im.crop((2,2,14,10)).resize((48,32),Image.Resampling.NEAREST).convert('RGBA')
    return Image.open(io.BytesIO(base64.b64decode(res['image']))).convert('RGBA')
out=Image.new('RGBA',(96,len(fields)*32))
labels={}
fail=[]
for i,(k,label,lo,hi) in enumerate(fields):
    low=int(lo)
    high=highs.get(k,int(hi))
    a,b=[sample(k,i,v) for v in (low,high)]
    labels[k]=[i,low,high]
    if k in runtime:
        print(k,a,b)
        if a==b:fail.append(k)
        continue
    if a.tobytes()==b.tobytes():fail.append(k);continue
    if k not in variants:
        def crop(im,j):
            x,y=j%8*16,j//8*16
            return im.crop((x,y,x+16,y+16))
        def score(j):
            return sum(x!=y for x,y in zip(crop(a,j).tobytes(),crop(b,j).tobytes()))
        best=sorted([j for j in range(192) if j%64<56],key=score,reverse=True)
        ids=list(dict.fromkeys(j%64 for j in best))[:6]
        for m,id in enumerate(ids):
            j=next(j for j in best if j%64==id)
            for side,im in enumerate((a,b)):out.paste(crop(im,j),(side*48+m%3*16,i*32+m//3*16))
    else:
        out.paste(a,(0,i*32));out.paste(b,(48,i*32))
print('No effect:',fail,flush=True)
if '--write' in sys.argv:
    out.save(root/'ui/examples.png')
    (root/'ui/examples.json').write_text(json.dumps(labels,indent=1)+'\n')
assert not fail,fail
assert json.loads((root/'ui/examples.json').read_text())==labels
assert Image.open(root/'ui/examples.png').tobytes()==out.tobytes()
print('Workshop passed',len(fields),'paired checks including 8 runtime exports and 4 placement maps')
