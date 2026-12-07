@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"

py -3 --version >nul 2>&1
if not errorlevel 1 (
    py -3 -B scripts\launch_full_edition.py %*
    goto done
)

python --version >nul 2>&1
if not errorlevel 1 (
    python -B scripts\launch_full_edition.py %*
    goto done
)

echo Python 3 was not found. Install Python 3 from https://www.python.org/downloads/ and try again.
goto failed

:done
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Unable to start CARAPACE. Check the error above.
pause
popd
exit /b 1
