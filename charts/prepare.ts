// Paints the wall charts and saves them where the website finds them:
//
//   node charts/prepare.ts [slug ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { launch } from '../scripts/browser.mjs';

const ALL = ['moon', 'palm', 'electricity', 'patterns', 'bread', 'sound'];
/** The large one is looked at from near, the small one hangs in a row. */
const SIZES = [
  { ending: '', wide: 1440, quality: 0.8 },
  { ending: '-s', wide: 480, quality: 0.82 },
];
const out = new URL('../public/charts/', import.meta.url);
mkdirSync(out, { recursive: true });

const asked = process.argv.slice(2);
const slugs = asked.length ? asked : ALL;
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error', clearScreen: false });
await server.listen();
const browser = await launch();

async function chart(slug: string): Promise<void> {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(slug, error));
  await page.goto(`${server.resolvedUrls!.local[0]}charts/index.html?chart=${slug}`);
  await page.waitForFunction(() => document.title === 'done', { timeout: 120_000 });
  for (const { ending, wide, quality } of SIZES) {
    const data = await page.evaluate(
      (wide, quality) => {
        const whole = document.querySelector('canvas')!;
        const small = Object.assign(document.createElement('canvas'), { width: wide, height: (wide / 3) * 4 });
        const pen = small.getContext('2d')!;
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(whole, 0, 0, small.width, small.height);
        return small.toDataURL('image/webp', quality);
      },
      wide,
      quality,
    );
    const bytes = Buffer.from(data.split(',')[1]!, 'base64');
    writeFileSync(new URL(`${slug}${ending}.webp`, out), bytes);
    console.log(`${slug}${ending}.webp`.padEnd(20), `${Math.round(bytes.length / 1000)} kB`);
  }
  await page.close();
}

// Two at a time: a chart keeps one core busy for a quarter of a minute.
const waiting = [...slugs];
const hand = async (): Promise<void> => {
  for (let slug = waiting.shift(); slug; slug = waiting.shift()) await chart(slug);
};
await Promise.all([hand(), hand()]);
await browser.close();
await server.close();
