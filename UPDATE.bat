@echo off
set PYTHONUTF8=1
chcp 65001 >nul
python "%~dp0_tools\update.py"
echo.
pause
