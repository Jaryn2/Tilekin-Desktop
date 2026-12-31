"""Record median dispatch and transfer times from a release build, in ms."""
import json
from statistics import median
import subprocess
import sys

exe = sys.argv[1]
p = json.loads(subprocess.check_output([exe, 'default']))
results = []
for size, frames in [(16, 4), (32, 8), (64, 16)]:
    request = dict(op='performance', args=dict(action='bench', project=dict(p, size=size, frames=frames)))
    result = json.loads(subprocess.check_output([exe, 'rpc'], input=json.dumps(request).encode()))
    assert (result['size'], result['frames']) == (size, frames)
    for run in result['runs']:
        samples = run['samples']
        run['medianMs'] = round(median(samples), 3) if len(samples) == 5 else None
    results.append(result)
print(json.dumps(results, indent=2))
