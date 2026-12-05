@echo off
setlocal
pushd "%~dp0" || exit /b 1

where py >nul 2>&1
if errorlevel 1 (
    python -B scripts\launch_full_edition.py %*
) else (
    py -3 -B scripts\launch_full_edition.py %*
)
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Unable to start CARAPACE. Check the error above.
pause
popd
exit /b 1
