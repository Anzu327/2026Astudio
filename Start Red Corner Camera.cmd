@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "VENV_DIR=.venv-camera-win"
set "CAMERA_PYTHON=%VENV_DIR%\Scripts\python.exe"

if not exist "%CAMERA_PYTHON%" (
    py -3 --version >nul 2>&1
    if not errorlevel 1 (
        py -3 -m venv "%VENV_DIR%"
    ) else (
        python --version >nul 2>&1
        if errorlevel 1 (
            echo Python 3 was not found. Install Python 3 from https://www.python.org/downloads/ and try again.
            goto failed
        )
        python -m venv "%VENV_DIR%"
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
