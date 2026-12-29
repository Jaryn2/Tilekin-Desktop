"""Pack raw Tilekin reference sheets as an indexed set of lossless PNG streams.

Usage from the desktop root: python3 scripts/pack_catalog.py <reference-directory>
Inputs are the original Tilekin 8.1 catalog render, RGBA, natural 16px cells.
"""
import sys, json, zlib, struct
from pathlib import Path

root = Path(sys.argv[1])
def lines(name):
    return (root / (name+'.txt')).read_text(encoding='utf-8-sig').splitlines()

def number(i):
    return struct.pack('>I', i)

def chunk(key, data):
    return number(len(data)) + key + data + number(zlib.crc32(key+data))

def image(raw, w):
    row = w*4
    assert len(raw)%row==0
    head = number(w)+number(len(raw)//row)+bytes([8,6,0,0,0])
    data = b''.join(b'\0'+raw[i:i+row] for i in range(0,len(raw),row))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',head)+chunk(b'IDAT',zlib.compress(data,7))+chunk(b'IEND',b'')

data = bytearray()
index = [0]
catalog = {'entries':[], 'colors':[]}
for group, key, count in [('presets','preset',104),('kit','kit',962)]:
    names=lines(group)
    assert len(names)==count
    for i,name in enumerate(names):
        raw=(root / (key+str(i)+'.rgba')).read_bytes()
        assert len(raw) in [65536,262144]
        data+=image(raw,128)
        index.append(len(data))
        catalog['entries'].append([name,len(raw)//65536])
for group in ['materials','decor']:
    raw=(root/(group+'.rgba')).read_bytes()
    catalog[group]=lines(group)
    assert len(raw)==1024*len(catalog[group])
    Path('ui/'+group+'.png').write_bytes(image(raw,16))
for line in lines('colors'):
    name,ramp=line.split('|')
    catalog['colors'].append([name,[int(v) for v in ramp.split(',')]])
Path('art/catalog.bin').write_bytes(b''.join(number(i) for i in index)+data)
Path('ui/catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':')))
