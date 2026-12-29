"""Exercise Desktop-only state across editable transfer and exported climate settings."""
from advanced import app,call
from pathlib import Path
from PIL import Image
import json,subprocess,tempfile,base64,io

def run(*args):subprocess.run([app,*args],check=True)
def read(path):return json.loads(path.read_text())
def pixels(path):
    with Image.open(path) as im:return im.convert('RGBA').tobytes()
p=call("advanced",kind="preset",index=0)
p.update(frames=3,w=21,h=11,cells=[j%3!=0 for j in range(231)],grain=3,outline=3)
s=p['studio']
w=s['work']
s.update(layers=[dict(kind=2,width=2,color=0xffdd74,density=90,opacity=100,name='Gold')],locked=[8],holds=[1,2,4],order=[2,0,1])
w.update(keys={'0':[0,0,0,0],'2':[12,22,0,0]},stamp=[0x113344]*256,terrain={'-5,0':3})
s["effects"]["active"]=0
assert set(call("preview",project=p)["timing"]["speeds"])=={0}
w['values'].update(split=1,manifest=1,lighting=1,propTop=1,propFlip=1,trace=1,windSpeed=240,propSize=4,spacing=0,buildup=4,patchLight=10,spreadGrowth=1,seasonArt=1,chance=0)
w['advanced']['randomFill']=False
w['advanced']['tools'].update(lighting=False,split=False,threshold=77,chance=100,manifest=False,propTop=False)
w['values']['cutoff']=188
w['meta']['selection']='0,4,1065,0'
with tempfile.TemporaryDirectory() as d:
    root=Path(d)
    src=root/'original.tilekin'
    src.write_text(json.dumps(p))
    run('render',src,root/'reference.png')
    run('deliver',src,'unity',root/'transfer')
    for form in ('Editable','Pixel copy'):
        data=root/'transfer'/(form+'.json')
        restored=call('catalog',project=read(data))['project']
        t=restored['studio']
        for k in ('w','h','cells','grain','outline'):assert restored[k]==p[k],k
        for k in ('locked','holds','order','effects'):assert t[k]==s[k],k
        for k in ('keys','values','terrain','stamp'):assert t['work'][k]==w[k],k
        assert t['layers'][0]['name']=='Gold'
        run('render',data,root/'again.png')
        assert pixels(root/'reference.png')==pixels(root/'again.png'),form
    run('export',src,root/'engine','Unity')
    target=root/'engine/Unity'
    meta=read(target/'Terrain.json')
    assert len(list((target/"Lighting").glob("*.png")))==5 and meta["split"] and meta["active"]==0
    assert meta['world']['propTop'] and meta['world']['propFlip']
    tools=read(target/"Settings.json")["blueprint"]["tools"]
    assert tools["lighting"] and tools["split"] and tools["manifest"] and tools["propTop"]
    assert tools["threshold"]==188 and tools["chance"]==0
    assert meta['fixedFill'] and not meta['vary']
    for k in ('trace','windSpeed','propSize','spacing','buildup','patchLight','spreadGrowth','seasonArt','chance'):
        assert meta['world'][k]==w['values'][k],k
    assert meta['world']['stamp']==w['stamp']
    for slot in range(16):
        path=target/(f'Seasons/Phase{slot:02}.png' if slot else 'Atlas.png')
        expected=call('preview',project=p,season=(slot//4+1)%4,light=slot%4)
        assert pixels(path)==pixels(io.BytesIO(base64.b64decode(expected['image']))),slot
    print('Desktop canvas, keys, locked layers, editable and frozen pixels, 16 phase exports passed',flush=True)
    for kind,count in [('selection',3),('starters',104)]:
        dest=root/kind
        run('deliver',src,kind,dest)
        projects=list(dest.glob('*.tilekin'))
        assert len(projects)==count,(kind,len(projects))
        for f in projects:
            project=read(f)
            assert project['studio']['work']['advanced']['parts']
            assert project['cells']==p['cells']
            run('render',f,root/'batch.png')
            assert pixels(root/'batch.png')==pixels(f.with_suffix('.png')),f
        print(kind,count,'editable projects reopened and matched PNGs',flush=True)
