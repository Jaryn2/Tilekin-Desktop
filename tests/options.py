"""Run every catalog selection through the Rust preview bridge and decode each result."""
import base64
from copy import deepcopy
from io import BytesIO
import json
from pathlib import Path
from PIL import Image
from advanced import call

def read(path):
    return json.loads(Path(path).read_text())

def render(p):
    result=call('preview', project=p)
    with Image.open(BytesIO(base64.b64decode(result['image']))) as im:
        assert im.size==(128,128*p['frames'])
        assert im.convert('RGBA').getchannel('A').getbbox()

def stack(p):
    return p['studio']['work']['advanced']

p=call('advanced',kind='preset',index=0)
p['frames']=1
data=read('ui/advanced.json')
# An asymmetric test stamp also exercises Custom and masked choices.
art=dict(size=4,pixels=[0xff5533,0x133355,0x640fff,-1]*4,cell=-1,frame=-1,name='Probe')
selections=0
for kind,group in enumerate(data['parts']):
    for j,ramp in enumerate(group['ramps']):
        q=deepcopy(p)
        if kind==11:
            stack(q)['parts'].append(group['initial'].copy())
        layer=stack(q)['parts'][kind]
        assert layer['type']==kind
        layer.update(choice=j,colors=ramp,visible=True)
        if (kind,j) in ((2,7),(3,5),(11,0)):
            layer.update(art=art)
        if kind==9:
            layer.update(density=100,scale=72)
        render(q)
        selections+=1
    print(data['types'][kind],len(group['ramps']),flush=True)
for name,palette in read('ui/catalog.json')['colors']:
    q=deepcopy(p)
    q['studio']['palette']=palette
    stack(q)['limit']=len(palette)
    render(q)
for name,look in read('ui/styles.json').items():
    q=deepcopy(p)
    q['studio']['look']=look
    render(q)
for field,kind,options in [('blend',10,data['blends']),('placement',9,data['zones'])]:
    for j,_ in enumerate(options):
        q=deepcopy(p)
        stack(q)['parts'][kind].update(visible=True,density=100,**{field:j})
        render(q)
print(selections,'layer selections, all palettes, looks, blends and placements rendered')
