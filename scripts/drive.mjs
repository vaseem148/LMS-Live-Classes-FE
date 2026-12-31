// Goes to school in real browsers, with a server of its own.
//
//   pnpm build
//   pnpm drive teach|learn|class|office|open [folder]   one of the journeys in scripts/journeys, with pictures in the folder
//   pnpm drive pages                                    every page in six widths, with axe
//   pnpm drive weight                                   what a phone has to load before it shows the start page
//
// Every journey can run next to the others: they take a port of their own, or the one in PORT.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { launch, sleep } from './browser.mjs';

const JOURNEYS = ['teach', 'learn', 'class', 'office', 'open', 'pages', 'weight'];
const [, , what = 'class', folder] = process.argv;
if (!JOURNEYS.includes(what)) throw new Error(`There is no journey “${what}”. There are: ${JOURNEYS.join(', ')}.`);
const here = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 4300 + JOURNEYS.indexOf(what) * 10);
/** With AT the journey goes through a server that runs already, like the one of `pnpm dev`. */
const web = process.env.AT ?? `http://localhost:${port}`;
if (folder) await mkdir(folder, { recursive: true });

let bad = 0;
export const check = (good, text) => {
  if (!good) bad++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${text}`);
};
// A machine without a graphics card draws every board with the processor.
const minutes = process.env.CI ? 10 : 3;
setTimeout(() => (check(false, 'this takes too long'), process.exit(1)), minutes * 60_000).unref();

// ---- the server ---------------------------------------------------------------------------------------------------------------------------

let server;
let data;
if (!process.env.AT) {
  const program = [process.env.SABBURA, '../sabbura-api/target/release/sabbura.exe', '../sabbura-api/target/release/sabbura']
    .filter(Boolean)
    .map((path) => resolve(here, path))
    .find(existsSync);
  if (!program)
    throw new Error('Build the server first: cargo build --release in ../sabbura-api, or say where it is in SABBURA.');
  data = await mkdtemp(join(tmpdir(), 'sabbura-drive-'));
  server = spawn(program, {
    env: { ...process.env, PORT: port, STATE: data, WEB_DIR: join(here, 'dist'), RUST_LOG: 'warn' },
    stdio: 'inherit',
  });
  for (let i = 0; !(await fetch(`${web}/api/front`).catch(() => null))?.ok; i++) {
    if (i > 150) throw new Error('The server does not start.');
    await sleep(100);
  }
}

/** A cable to the school, for one browser. When it is cut, nothing answers any more, and what was open is closed. */
async function cable(at) {
  const target = new URL(web);
  const wires = new Set();
  const socket = createServer((near) => {
    const far = connect(Number(target.port), target.hostname);
    const pair = [near, far];
    for (const end of pair) {
      wires.add(end);
      end.on('error', () => {});
      end.on('close', () => (wires.delete(end), pair.forEach((other) => other.destroy())));
    }
    near.pipe(far).pipe(near);
  });
  const plug = () => new Promise((done) => socket.listen(at, done));
  await plug();
  return {
    web: `http://localhost:${at}`,
    plug,
    cut() {
      socket.close();
      for (const end of wires) end.destroy();
    },
  };
}

// ---- people in front of screens -----------------------------------------------------------------------------------------------------------

const browser = await launch([
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--autoplay-policy=no-user-gesture-required',
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  ...(process.env.CI ? ['--no-sandbox'] : []),
]);

/** A window. `context` is the browser it belongs to, and so the visitor that the server sees. */
async function look(name, path, { width = 1280, height = 860, phone = width < 600, context, from = web } = {}) {
  const own = context ?? (await browser.createBrowserContext());
  const page = await own.newPage();
  page.setDefaultTimeout(20_000);
  await page.setViewport({ width, height, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  page.on('pageerror', (e) => check(false, `${name}: ${e.stack ?? e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/net::ERR|Failed to load|WebSocket connection/.test(m.text()))
      check(false, `${name}: ${m.text()}`);
  });
  await page.evaluateOnNewDocument(() => {
    window.find = (text, part) =>
      [...document.querySelectorAll(part)].find((one) => {
        const names = [one.innerText?.trim() ?? '', one.textContent.trim(), one.getAttribute('aria-label') ?? ''];
        return !one.disabled && one.checkVisibility() && names.some((each) => each.startsWith(text));
      });
  });
  const go = (to) => page.goto(from + to, { waitUntil: 'load' });
  if (path) await go(path);
  /** Waits for something, and leaves a picture when it does not happen. */
  const until = (what, test, ...about) =>
    page.waitForFunction(test, { polling: 25 }, ...about).catch(async () => {
      const file = join(tmpdir(), `sabbura-${name}.png`);
      await page.screenshot({ path: file });
      throw new Error(`${name} waits for ${what}. See ${file}`);
    });
  return {
    name,
    page,
    context: own,
    go,
    until,
    /** Presses what begins with this text. */
    async press(text, part = 'button, a, label, summary') {
      await until(`“${text}”`, (t, p) => window.find(t, p), text, part);
      await page.evaluate((t, p) => window.find(t, p).click(), text, part);
    },
    sees: (text, part = 'body') =>
      until(
        `“${text}” in ${part}`,
        (t, p) => [...document.querySelectorAll(p)].some((one) => one.innerText.includes(t)),
        text,
        part,
      ),
    gone: (text, part = 'body') =>
      until(
        `the end of “${text}” in ${part}`,
        (t, p) => ![...document.querySelectorAll(p)].some((one) => one.innerText.includes(t)),
        text,
        part,
      ),
    text: (part) => page.$eval(part, (one) => one.innerText.replace(/\s+/g, ' ').trim()),
    count: (part) => page.$$eval(part, (all) => all.length),
    /** Fills in the field with this name, instead of what is in it. */
    async type(label, text) {
      const field = 'input:not([type=radio], [type=checkbox]), textarea, select';
      await until(
        `the field “${label}”`,
        (t, f) =>
          window.find(t, 'label')?.querySelector(f) ??
          [...document.querySelectorAll(f)].some((one) => one.getAttribute('aria-label')?.startsWith(t)),
        label,
        field,
      );
      await page.evaluate(
        (t, f) => {
          const one =
            window.find(t, 'label')?.querySelector(f) ??
            [...document.querySelectorAll(f)].find((each) => each.getAttribute('aria-label')?.startsWith(t));
          one.focus();
          one.select?.();
        },
        label,
        field,
      );
      await page.keyboard.type(text);
    },
    key: (key) => page.keyboard.press(key),
    async picture(file) {
      if (folder) await page.screenshot({ path: join(folder, `${file}.png`) });
    },
    /** Asks the server as this visitor. */
    ask: (method, path, body) =>
      page.evaluate(
        async (m, p, b) => {
          const answer = await fetch(p, {
            method: m,
            headers: { 'content-type': 'application/json' },
            body: b && JSON.stringify(b),
          });
          return { status: answer.status, ...(await answer.json().catch(() => ({}))) };
        },
        method,
        path,
        body,
      ),
  };
}

/** Comes into a practice school through one of its doors. Without a key it is a new school. */
async function door(site, { key, name = site, path = `/${site}`, ...more } = {}) {
  const window = await look(name, '/check', more);
  const school = await window.page.evaluate(
    async (site, key) => {
      const post = (path, body) =>
        fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(
          (answer) => answer.json(),
        );
      const school = (await post('/api/practice', { key })).key;
      await post(`/api/${site}/practice`, { key: school });
      localStorage.setItem('sabbura.practice', school);
      return school;
    },
    site,
    key,
  );
  await window.go(path);
  return { ...window, school };
}

// ---- the journey --------------------------------------------------------------------------------------------------------------------------

try {
  const { default: journey } = await import(`./journeys/${what}.mjs`);
  await journey({ web, port, browser, folder, check, look, door, cable, sleep });
} catch (error) {
  check(false, error.stack ?? String(error));
}
await browser.close();
if (server) {
  const over = new Promise((done) => server.once('exit', done));
  server.kill();
  await over;
  await rm(data, { recursive: true, force: true }).catch(() => {});
}
console.log(bad ? `${bad} went wrong` : 'all went well');
process.exit(bad ? 1 : 0);
