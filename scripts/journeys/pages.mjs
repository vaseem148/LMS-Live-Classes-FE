// Looks at every page in six widths, and lets axe look for what would keep somebody out.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const WIDTHS = [320, 390, 768, 1024, 1440, 1920];
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

export default async function ({ check, door, look }) {
  const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const guest = await look('guest', '/');
  const learn = await door('learn');
  const [teach, office] = [await door('teach', { key: learn.school }), await door('office', { key: learn.school })];

  // ---- where to go
  const { sample } = await guest.ask('GET', '/api/front');
  const home = await learn.ask('GET', '/api/learn/home');
  const [moon, sound] = ['moon', 'sound'].map((slug) => home.courses.find((one) => one.slug === slug).id);
  const { lessons, classes } = await learn.ask('GET', `/api/learn/courses/${moon}`);
  const over = classes.find((one) => one.state === 'over').id;
  const { certificates } = await learn.ask('GET', '/api/learn/certificates');
  const test = await learn.ask('POST', `/api/learn/courses/${sound}/test`);
  const course = (await teach.ask('GET', '/api/teach/home')).courses[0].id;
  const planned = (await teach.ask('GET', `/api/teach/courses/${course}`)).classes.find((one) => one.state === 'planned').id;
  const mine = (await teach.ask('POST', '/api/teach/classes', { course, title: 'Questions about the moon', minutes: 30 })).id;
  await teach.ask('POST', `/api/teach/classes/${mine}/begin`);
  const { people } = await office.ask('GET', '/api/office/people');

  const all = [
    ...['/', '/practice', '/check', `/check#${sample.code}`, '/nowhere', '/learn/enter', '/teach/enter', '/office/enter'].map(
      (path) => [guest, path],
    ),
    ...[
      '',
      `/courses/${moon}`,
      ...lessons.slice(0, 2).map((one) => `/lessons/${one.id}`),
      '/review',
      '/certificates',
      `/certificates/${certificates[0].number}`,
      `/classes/${over}`,
      `/classes/${over}/notes`,
      `/classes/${mine}`,
      `/classes/${home.on[0].id}`,
      `/tests/${test.id}`,
      '/password',
    ].map((path) => [learn, `/learn${path}`]),
    ...[
      '',
      `/courses/${course}`,
      `/classes/${over}`,
      `/classes/${planned}`,
      `/classes/${mine}`,
      `/classes/${over}/notes`,
      '/password',
    ].map((path) => [teach, `/teach${path}`]),
    ...['', '/people', `/people?id=${people[0].id}`, '/courses', '/week', '/certificates'].map((path) => [
      office,
      `/office${path}`,
    ]),
  ];

  // ---- looking
  const seen = [];
  const wait = [...all.entries()];
  async function work() {
    for (let next; (next = wait.shift());) {
      const [n, [{ context }, path]] = next;
      const { page, until } = await look(path.split('#')[0], null, { context, width: 1440, height: 900 });
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      const web = guest.page.url().replace(/\/$/, '');
      await page.goto(web + path, { waitUntil: 'load' });
      await until('something to read', () => document.querySelector('h1, h2') && !document.querySelector('[aria-busy=true]'));
      await page.waitForNetworkIdle({ idleTime: 150, timeout: 4000 }).catch(() => {});
      await page.evaluate(axe);
      const bad = [];
      for (const width of WIDTHS) {
        await page.setViewport({ width, height: width < 700 ? 780 : 900 });
        // What changes its colour or its place with the width comes to rest first.
        await page.evaluate(async () => {
          for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
          const moves = document.getAnimations().filter((one) => one.effect.getComputedTiming().endTime !== Infinity);
          await Promise.all(moves.map((one) => one.finished.catch(() => {})));
        });
        const wide = await page.evaluate(async () => {
          const too = () => document.scrollingElement.scrollWidth - innerWidth;
          // Some pages show a list instead of a table, and need a moment for that.
          for (let i = 0; i < 20 && too() > 0; i++) await new Promise((done) => setTimeout(done, 25));
          const out = [...document.querySelectorAll('body *')].filter(
            (one) => one.getBoundingClientRect().right > innerWidth + 0.5,
          );
          return (
            too() > 0 &&
            `${too()} px too wide, up to ${out
              .slice(-3)
              .map((one) => `${one.localName}.${one.classList}`)
              .join(', ')}`
          );
        });
        if (wide) bad.push(`${width}: ${wide}`);
        const found = await page.evaluate(
          async (values) =>
            (await window.axe.run(document, { runOnly: { type: 'tag', values }, resultTypes: ['violations'] })).violations.map(
              (one) => [
                one.id,
                one.nodes.length,
                one.nodes[0].target.join(' '),
                one.nodes[0].failureSummary.split('\n')[1]?.trim(),
              ],
            ),
          RULES,
        );
        bad.push(...found.map(([id, count, target, why]) => `${width}: ${id}, ${count} times, first ${target}: ${why}`));
      }
      await page.close();
      seen[n] = [path.replace(/#.*/, '#…'), bad];
    }
  }
  await Promise.all(Array.from({ length: 5 }, work));
  for (const [path, bad] of seen) check(!bad.length, [path, ...bad].join('\n       '));
  console.log(`${seen.length} pages in ${WIDTHS.length} widths`);
}
