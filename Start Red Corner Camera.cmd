@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "CAMERA_PYTHON=.venv-camera\Scripts\python.exe"

if not exist "%CAMERA_PYTHON%" (
    where py >nul 2>&1
    if errorlevel 1 (
        python -m venv .venv-camera
    ) else (
        py -3 -m venv .venv-camera
    )
    if errorlevel 1 goto failed
)

"%CAMERA_PYTHON%" -c "import cv2; import websockets.asyncio.server" >nul 2>&1
if errorlevel 1 (
    "%CAMERA_PYTHON%" -m pip install -r requirements-camera.txt
    if errorlevel 1 goto failed
)

"%CAMERA_PYTHON%" -B scripts\camera_page_tracker.py --open-book --reverse %*
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Unable to start CARAPACE. Check the error above and verify Python 3 is installed.
pause
popd
exit /b 1
