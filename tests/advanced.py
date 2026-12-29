"""Check rendered frames against every baked Unity reference using Desktop's RPC and PNG exporter."""
import io, json, struct, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image
app=sys.argv[1]
archive=Path('art/catalog.bin').read_bytes()
offsets=struct.unpack_from('>1067I',archive)
def call(op,**args):
    return json.loads(subprocess.check_output([app,'rpc'],input=json.dumps(dict(op=op,args=args)).encode()))
def render(p):
    inp.write_text(json.dumps(p))
    subprocess.run([app,'render',inp,out],check=True)
    with Image.open(out) as im: return im.convert('RGBA').tobytes()
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        inp,out=Path(tmp)/'in.tilekin',Path(tmp)/'out.png'
        bad=[]
        tests=range(1066) if '--all' in sys.argv else [0,1,2,3,103,104,1065]
        for i in tests:
            p=call('advanced',kind='preset' if i<104 else 'kit',index=i if i<104 else i-104)
            assert p['studio']['work']['advanced']['parts']
            ref=Image.open(io.BytesIO(archive[4268+offsets[i]:4268+offsets[i+1]])).convert('RGBA').tobytes()
            if ref!=render(p): bad.append(i)
            if i%100==0: print(i,len(bad),flush=True)
        assert not bad,(len(bad),bad[:20])
        print(len(tests),'Unity sheets matched')
