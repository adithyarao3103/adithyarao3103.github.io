@echo off
set PYTHONUTF8=1
chcp 65001 >nul
python "%~dp0update.py"
echo.
pause
