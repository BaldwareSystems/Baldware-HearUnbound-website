// Full-page screenshot via Puppeteer.
// Usage: node screenshot.mjs http://localhost:3000 [label] [width]
// Saves to "./temporary screenshots/screenshot-N[-label].png" (never overwrites).
import puppeteer from 'puppeteer';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const [url = 'http://localhost:3000', label = '', widthArg] = process.argv.slice(2);
const width = Number(widthArg) || 1440;
const dir = 'temporary screenshots';
await mkdir(dir, { recursive: true });

const nums = (await readdir(dir))
  .map((f) => /^screenshot-(\d+)/.exec(f)?.[1])
  .filter(Boolean).map(Number);
const n = (nums.length ? Math.max(...nums) : 0) + 1;
const out = join(dir, `screenshot-${n}${label ? '-' + label : ''}.png`);

const browser = await puppeteer.launch();
const page = await browser.newPage();
await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1800)); // let the load animation finish
const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
if (scrollW > width) console.warn(`Warning: horizontal scroll (${scrollW}px wide at ${width}px viewport)`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`Saved ${out}`);
