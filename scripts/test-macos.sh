#!/bin/bash
# Exercise a copy from the DMG on a fresh, disposable arm64 runner.
set -euo pipefail
[[ "$RUNNER_ENVIRONMENT" == github-hosted && "$(uname -m)" == arm64 ]]
image="$RUNNER_TEMP/install.dmg"
mount="$RUNNER_TEMP/mounted"
app="/Applications/Tilekin Studio.app"
test ! -e "$app"
mkdir "$mount"
hdiutil verify "$image"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$image"
test -L "$mount/Applications"
sudo ditto "$mount/Tilekin Studio.app" "$app"
hdiutil detach "$mount"
codesign --verify --deep --strict --verbose=2 "$app"
exe="$app/Contents/MacOS/tilekin-studio"
test -x "$app/Contents/MacOS/tilekin-weave"
plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist"
open -n "$app"
sleep 8
swift - <<'SWIFT'
import AppKit
let apps = NSWorkspace.shared.runningApplications.filter { $0.bundleURL?.path == "/Applications/Tilekin Studio.app" }
guard let app = apps.first, app.isFinishedLaunching, !app.isTerminated else { fatalError("App failed to launch") }
print("Tilekin launched",app.processIdentifier)
let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
guard list.contains(where: { w in
 guard let pid=w["kCGWindowOwnerPID"] as? Int, let rect=w["kCGWindowBounds"] as? [String:Any] else {return false}
 return pid == Int(app.processIdentifier) && (rect["Width"] as? Int ?? 0)>=680 && (rect["Height"] as? Int ?? 0)>=560
}) else {fatalError("No visible editor window")}
print("Visible editor window verified")
app.terminate()
SWIFT
python tests/files.py "$exe"
if [[ "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" == "$(python -c 'import json; print(json.load(open("tauri.conf.json"))["version"])')" ]]; then
  python tests/adapter_pixels.py "$exe"
fi
python tests/protocol.py "$exe"
python tests/samples.py "$exe"
python tests/roundtrip.py "$exe"
python tests/workshop.py "$exe"
