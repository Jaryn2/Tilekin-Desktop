"""Example Tilekin exporter. Run on a generated target directory to add a Tiled TSX file."""
from pathlib import Path
import json, sys, xml.etree.ElementTree as ET

def run(folder: Path):
    meta = json.loads((folder / 'Terrain.json').read_text(encoding='utf-8'))
    if meta.get('version') != 1 or not (folder / 'Atlas.png').is_file():
        raise ValueError('Expected a v1 export with Atlas.png')
    n, frames = meta['size'], meta['frames']
    t = ET.Element('tileset', version='1.10', name='Terrain', tilewidth=str(n),
                   tileheight=str(n), columns='8', tilecount=str(64 * frames))
    ET.SubElement(t, 'image', source='Atlas.png', width=str(8*n), height=str(8*n*frames))
    if frames > 1:
        for i in range(64):
            animation = ET.SubElement(ET.SubElement(t, 'tile', id=str(i)), 'animation')
            for f in meta['timeline']:
                ET.SubElement(animation, 'frame', tileid=str(i+64*f), duration=str(round(1000/meta['fps'])))
    ET.indent(t)
    with (folder / 'Terrain.tsx').open('xb') as out:
        ET.ElementTree(t).write(out, encoding='utf-8', xml_declaration=True)

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 scripts/export_tsx.py EXPORT_DIRECTORY')
    run(Path(sys.argv[1]))
