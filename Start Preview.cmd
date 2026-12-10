@echo off
REM Double-click to preview the Hear Unbound site at http://localhost:3000
REM Keep this window open while you browse. Close it to stop the preview.
cd /d "%~dp0"
start "" http://localhost:3000
node serve.mjs
