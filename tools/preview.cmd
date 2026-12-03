@echo off
start "" http://localhost:8130
node "%~dp0preview.cjs"
pause
