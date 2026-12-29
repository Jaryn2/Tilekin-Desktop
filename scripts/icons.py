"""Build Advanced browser thumbnails from editable projects and their renderer."""
from PIL import Image
from pathlib import Path
import json, subprocess, sys

def weave(*args, design=None):
    return subprocess.check_output([sys.argv[1],*args],input=json.dumps(design).encode() if design else None)
def icon(d, size=24):
    d.update(size=size,animate=False)
    return Image.frombytes('RGBA',(8*size,8*size),weave('render','1','0',design=d)).crop((0,0,size,size))
strip=Image.new('RGBA',(24,24*104))
for i in range(104):
    strip.paste(icon(json.loads(weave('preset',str(i)))),(0,i*24))
strip.save('ui/biomes.png')
parts=json.loads(Path('ui/advanced.json').read_text())['parts']
for kind,file in [(4,'edges'),(5,'walls')]:
    d=json.loads(weave('preset','0'))
    d['parts']=[p for p in d['parts'] if (p['type'] not in (4,5,9) if kind==4 else p['type']==1)]
    if kind==5:d['view']=1
    strip=Image.new('RGBA',(32,32*len(parts[kind]['options'])))
    for i in range(len(parts[kind]['options'])):
        p=dict(parts[kind]['initial'],choice=i,width=5 if kind==4 else 8)
        if kind==4:
            p['colors']=[sum(int((0xd39747>>s&255)*(1-t)+(col>>s&255)*t+.5)<<s for s in [16,8,0]) for t,col in zip([.81,.54,.26,0,.36,.74],[0x100c28,0x1d1736,0x172739,0,0xfff19c,0xffffe5])]
        strip.paste(icon(dict(d,parts=d['parts']+[p]),32),(0,i*32))
    strip.save('ui/'+file+'.png')
