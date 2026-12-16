@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Cai Node.js 22+ tai https://nodejs.org/ & pause & exit /b 1)
node start.mjs
pause
