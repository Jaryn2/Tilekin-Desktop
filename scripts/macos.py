"""Make a locally signed Apple Silicon test DMG. Run after npm run desktop -- --bundles app."""
from pathlib import Path
import os, sys, subprocess, dmgbuild

source = Path(os.environ.get('CARGO_TARGET_DIR', 'target')).resolve()
app = source / 'release/bundle/macos/Tilekin Studio.app'
image = Path(sys.argv[1]).resolve()
if image.exists():
    raise FileExistsError(image)
if not app.is_dir():
    raise FileNotFoundError(app)
subprocess.run(['codesign','--force','--sign','-','--timestamp=none',str(app / 'Contents/MacOS/tilekin-weave')],check=True)
subprocess.run(['codesign','--force','--sign','-','--timestamp=none',str(app)],check=True)
subprocess.run(['codesign','--verify','--deep','--strict','--verbose=2',str(app)],check=True)
dmgbuild.build_dmg(str(image), 'Tilekin Studio', settings={
    'format':'UDZO',
    'filesystem':'HFS+',
    'files':[str(app)],
    'symlinks':{'Applications':'/Applications'},
    'icon_locations':{'Tilekin Studio.app':(145,112),'Applications':(495,112)},
    'window_rect':((170,150),(640,240)),
    'icon_size':106,
    'text_size':14,
    'icon':str(app / 'Contents/Resources/icon.icns'),
    'background':'builtin-arrow',
})
subprocess.run(['hdiutil','verify',str(image)],check=True)
