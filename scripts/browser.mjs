// Finds Chrome or Edge, and collects what goes wrong in a page. Used by drive.mjs, by the wall charts and by the classes.
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launch(args = []) {
  const executablePath = CANDIDATES.find((path) => existsSync(path));
  if (!executablePath) throw new Error('Chrome or Edge was not found. Set CHROME.');
  return puppeteer.launch({
    executablePath,
    headless: true,
    // The board needs a graphics card, or its stand-in on machines without one.
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader', '--mute-audio', ...args],
  });
}
