#!/bin/bash
set -e
cd "$(dirname "$0")"

python=.venv-camera/bin/python
if [[ ! -x "$python" ]]; then
    python3 -m venv .venv-camera
fi
if ! "$python" -c 'import cv2; import websockets.asyncio.server' >/dev/null 2>&1; then
    "$python" -m pip install -r requirements-camera.txt
fi
exec "$python" -B scripts/camera_page_tracker.py --open-book --reverse "$@"
