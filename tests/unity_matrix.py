"""Exercise Desktop exports in a new, disposable Unity editor project.
Run from the Desktop checkout with Python 3.10+, an installed editor and a new scratch directory.
"""
import json
from pathlib import Path
import shutil
import subprocess
import sys

program, editor, scratch = map(lambda arg: Path(arg).resolve(), sys.argv[1:4])
if not (program.is_file() and editor.is_file()):
    sys.exit("Expected paths to the Studio and Unity executables")
scratch.mkdir(exist_ok=False)
project = scratch / 'Project'
destination = project / 'Assets/Desktop'
tests = destination / 'Editor'
tests.mkdir(parents=True)
(project / 'ProjectSettings').mkdir()
(project / 'Packages').mkdir()
packages = ['2d.tilemap', '2d.sprite', 'modules.tilemap', 'modules.jsonserialize']
(project / 'Packages/manifest.json').write_text(json.dumps({
    'dependencies': {'com.unity.' + k: '1.0.0' for k in packages}
}))
for script in ('Check', 'ClimateTest', 'ReloadCheck', 'SyncTest', 'WorldTest'):
    shutil.copyfile(Path('tests') / (script + '.cs'), tests / (script + '.cs'))

def editor_test(name, *markers, auto_quit=True):
    log = scratch / (name + '.log')
    cmd = [editor, '-batchmode', '-nographics', '-projectPath', project,
           '-logFile', log, '-executeMethod', name + '.Run']
    if auto_quit:
        cmd.append('-quit')
    status = subprocess.run(cmd, timeout=600)
    text = log.read_text(errors='replace')
    lines = [line for line in text.splitlines() if line.startswith(('STUDIO_', 'RELOADED_', 'Unity Editor version:'))]
    print(*lines, sep='\n', flush=True)
    if status.returncode or any(marker not in text for marker in markers):
        sys.exit('Editor verification failed. Inspect ' + str(log))

def export(source, folder):
    target = scratch / folder
    subprocess.run([program, 'export', source, target, 'Unity'], check=True)
    shutil.copytree(target / 'Unity', destination, dirs_exist_ok=True)

export('Samples/Clover Cay.tilekin', 'Palette')
editor_test('Check', 'STUDIO_CHECK_OK 1', 'STUDIO_ANIMATION_OK',
            'STUDIO_JUNCTION_OK', 'STUDIO_STATIC_APPEND_RULES_OK')
doc = json.loads(Path('Samples/Clover Cay.tilekin').read_text())
studio = doc.setdefault('studio', {})
studio.setdefault('effects', {}).update(collision=2, destructible=1, damageStages=2)
work = studio.setdefault('work', {})
work['polygon'] = [[0, 0], [1, 0], [1, 1]]
work.setdefault('values', {}).update(contact=1, clock=1, seasons=1, dayLength=60)
scene = scratch / 'Test.tilekin'
scene.write_text(json.dumps(doc))
export(scene, 'Gameplay')
editor_test('WorldTest', 'STUDIO_WORLD_OK')
editor_test('ReloadCheck', 'RELOADED_POLYGON')
editor_test('SyncTest', 'STUDIO_SYNC_OK', auto_quit=False)
subprocess.run([sys.executable, 'tests/climate.py', program, scratch / 'Seasons'], check=True)
shutil.copytree(scratch / 'Seasons/Unity', destination, dirs_exist_ok=True)
editor_test('ClimateTest', 'STUDIO_CLIMATE_OK')
print('Desktop Unity integration matrix passed')
