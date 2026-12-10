# Hear Unbound prototype

Phase 1 static landing page. The site lives in `site/`.

## Preview it

Double-click **Start Preview.cmd**. Your browser opens at http://localhost:3000. Keep the black window open while you look; close it to stop.

Or from a terminal: `node serve.mjs`

## Local setup

- Node.js LTS (v26.14.0), installed with winget.
- Puppeteer is installed in `node_modules/`. Its Chrome is at `C:\Users\jayma\.cache\puppeteer\chrome\win64-158.0.8127.91\`.
- Screenshots: `node screenshot.mjs http://localhost:3000 [label] [width]`, for example `node screenshot.mjs http://localhost:3000 mobile 390`. Files go to `temporary screenshots/`.
