#!/bin/bash
set -e
cd "$(dirname "$0")"

if [[ -x ".venv-camera/bin/python" ]]; then
    venv_dir=".venv-camera"
else
    venv_dir=".venv-camera-mac"
fi
python="$venv_dir/bin/python"
if [[ ! -x "$python" ]]; then
    python3 -m venv "$venv_dir"
fi
if ! "$python" -c 'import cv2; import websockets.asyncio.server' >/dev/null 2>&1; then
    "$python" -m pip install -r requirements-camera.txt
fi
exec "$python" -B scripts/camera_page_tracker.py --open-book --reverse "$@"
