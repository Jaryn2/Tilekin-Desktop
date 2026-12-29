#!/usr/bin/env bash
# Only install and remove packages on disposable CI machines.
set -euo pipefail
[[ ${RUNNER_ENVIRONMENT:-} == github-hosted ]] || exit 1
case "$1" in
  ubuntu)
    sudo apt-get update
    sudo apt-get install -y ./packages/*.deb
    sudo apt-get install -y xvfb xauth xdotool dbus-x11 desktop-file-utils python3-venv
    python3 -m venv "$RUNNER_TEMP/checks"
    export PATH="$RUNNER_TEMP/checks/bin:$PATH"
    python3 -m pip install Pillow pytiled-parser
    bash "$0" check
    sudo apt-get remove -y tilekin-studio
    test ! -e /usr/bin/tilekin-studio
    echo 'Ubuntu uninstall passed'
    ;;
  fedora)
    docker run --rm -v "$PWD:/work" -w /work -e RUNNER_ENVIRONMENT fedora:45 bash "$0" rpm
    ;;
  rpm)
    cat /etc/fedora-release
    dnf -y install ./packages/*.rpm
    dnf -y install python3-pip xorg-x11-server-Xvfb xorg-x11-xauth xdotool desktop-file-utils dbus-daemon dejavu-sans-fonts shadow-utils util-linux
    python3 -m venv /tmp/checks
    /tmp/checks/bin/pip install Pillow pytiled-parser
    useradd -m tester
    runuser -u tester -- env PATH="/tmp/checks/bin:$PATH" RUNNER_ENVIRONMENT=github-hosted bash "$0" check
    cp /tmp/tilekin-screen.png screenshot.png
    dnf -y remove tilekin-studio
    test ! -e /usr/bin/tilekin-studio
    echo 'Fedora uninstall passed'
    ;;
  check)
    exe=/usr/bin/tilekin-studio
    test -x "$exe"
    sha256sum "$exe"
    desktop=$(grep -il '^Name=Tilekin Studio$' /usr/share/applications/*.desktop | head -1)
    cat "$desktop"
    desktop-file-validate "$desktop"
    test -x /usr/bin/tilekin-weave
    export PYTHONDONTWRITEBYTECODE=1
    python3 tests/samples.py "$exe"
    python3 tests/roundtrip.py "$exe"
    python3 tests/settings.py "$exe"
    python3 tests/files.py "$exe"
    python3 tests/adapter_pixels.py "$exe"
    timeout 90 python3 tests/protocol.py "$exe"
    export GDK_BACKEND=x11 LIBGL_ALWAYS_SOFTWARE=1
    dbus-run-session -- bash "$0" window
    ;;
  window)
    export DISPLAY=:97
    Xvfb "$DISPLAY" -screen 0 1600x1000x24 -nolisten tcp &
    xvfb=$!
    trap 'kill "$xvfb" 2>/dev/null || true' EXIT
    sleep 2
    tilekin-studio &
    app=$!
    timeout 45 xdotool search --sync --onlyvisible --name 'Tilekin Studio'
    sleep 7
    kill -0 "$app"
    python3 - <<'PY'
from PIL import ImageGrab
screen = ImageGrab.grab(xdisplay=":97")
screen.save("/tmp/tilekin-screen.png")
assert len(set(screen.resize((160,100)).getdata())) > 250, "Blank editor"
print("Editor window opened and rendered")
PY
    kill "$app"
    if [[ -w . ]]; then cp /tmp/tilekin-screen.png screenshot.png; fi
    ;;
  *) exit 2 ;;
esac
