"""Exercise the native plugin ABI and final color pipeline with a release binary."""
from base64 import b64encode, b64decode
from io import BytesIO
from pathlib import Path
from PIL import Image
import json
import subprocess
import sys


def call(op, **args):
    request = json.dumps(dict(op=op, args=args)).encode()
    return json.loads(subprocess.check_output([sys.argv[1], 'rpc'], input=request))


def render(p):
    data = call('preview', project=p)
    return Image.open(BytesIO(b64decode(data['image']))).convert('RGBA')


identity = Path('examples/plugins/identity.wasm').read_bytes()
for n in [8, 16, 24, 32, 48, 64]:
    colors = [-1, 0, 0xffffff, 0x426584] * (n*n//4)
    result = call('module', size=n, module=b64encode(identity).decode(), pixels=colors)
    assert not result['bytes'] and result['pixels'] == colors

p = json.loads(subprocess.check_output([sys.argv[1], 'default']))
original = render(p)
values = p['studio']['work']['values']
for key, value in [('fxLift', -37), ('fxContrast', 42), ('fxLevels', 3), ('fxMono', 100)]:
    values[key] = value
    cpu = render(p)
    assert cpu.tobytes() != original.tobytes(), key
    assert cpu.getchannel('A').tobytes() == original.getchannel('A').tobytes()
    values['fxGpu'] = 1
    assert render(p).tobytes() == cpu.tobytes(), key
    del values[key], values['fxGpu']
assert render(p).tobytes() == original.tobytes()
values.update(fxLift=24, fxContrast=75, fxMono=20, fxLevels=17, fxGpu=1)
advanced = call('advanced', project=p, kind='kit', index=39)
assert all(advanced['studio']['work']['values'][k] == values[k] for k in
           ['fxLift', 'fxContrast', 'fxLevels', 'fxMono', 'fxGpu'])
print('Binary Wasm at six sizes, four independent color passes, alpha, GPU preference and Advanced carryover passed')
