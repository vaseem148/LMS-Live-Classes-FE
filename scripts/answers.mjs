// Somebody who has learned. They know the answers, because they have read what the school was filled with.
import { readFileSync } from 'node:fs';

const file = process.env.COURSES ?? new URL('../../sabbura-api/data/courses.json', import.meta.url);
const { courses } = JSON.parse(readFileSync(file, 'utf8'));
const all = courses.flatMap((course) => [...course.lessons.flatMap((lesson) => lesson.questions), ...course.final]);

/** Some questions have the same words. Then it is the one with the same things to choose from. */
function known(text, options) {
  const same = all.filter((one) => one.text === text);
  const found = same.find((one) => {
    const things = one.items ?? (one.kind === 'pairs' ? one.right : one.options);
    return !things || (options.length === things.length && options.every((option) => things.includes(option)));
  });
  if (!found) throw new Error(`Nobody has ever learned “${text}”.`);
  return found;
}

/** Fills in the question on a page, rightly or wrongly. Returns its kind. */
export async function answer({ page }, part = 'form.question', right = true) {
  const card = await page.$(part);
  const { text, options, left } = await card.evaluate((form) => {
    const heading = form.querySelector('h2').cloneNode(true);
    heading.querySelectorAll('span').forEach((one) => one.remove());
    const words = (all) => [...form.querySelectorAll(all)].map((one) => one.innerText.trim());
    return {
      text: heading.textContent.trim(),
      options: words('.options button > span, .both ol .grip > span'),
      left: words('.both ul li'),
    };
  });
  const one = known(text, options);
  const press = (selector, n) => card.evaluate((form, s, i) => form.querySelectorAll(s)[i].click(), selector, n);
  if (one.kind === 'one')
    await press(
      '.options button',
      options.findIndex((option) => (option === one.options[one.right]) === right),
    );
  else if (one.kind === 'many') {
    const good = one.right.map((n) => one.options[n]);
    for (const option of right ? good : good.slice(0, 1)) await press('.options button', options.indexOf(option));
    if (!right)
      await press(
        '.options button',
        options.findIndex((option) => !good.includes(option)),
      );
  } else if (one.kind === 'number' || one.kind === 'word') {
    const told = right ? String([one.right].flat()[0]) : one.kind === 'number' ? '-1' : 'nothing';
    await card.$eval('input', (field) => (field.focus(), field.select()));
    await page.keyboard.type(told);
  } else if (one.kind === 'place') {
    const image = await card.$('.place');
    await image.scrollIntoView();
    const box = await image.boundingBox();
    const [x, y] = right ? [one.x, one.y] : [(one.x + 50) % 100, (one.y + 50) % 100];
    await image.click({ offset: { x: (box.width * x) / 100, y: (box.height * y) / 100 } });
  } else {
    const goal = one.kind === 'order' ? one.items : left.map((thing) => one.right[one.left.indexOf(thing)]);
    const now = [...options];
    for (let i = 0; i < goal.length - 1; i++)
      for (let at = now.indexOf(goal[i]); at > i; at--) {
        await card.evaluate(
          (form, name) =>
            [...form.querySelectorAll('.both button')].find((button) => button.getAttribute('aria-label') === name).click(),
          `Up: ${goal[i]}`,
        );
        [now[at - 1], now[at]] = [now[at], now[at - 1]];
        await page.waitForFunction(
          (f, n, w) => f.querySelectorAll('.both ol .grip')[n].innerText.includes(w),
          {},
          card,
          at - 1,
          goal[i],
        );
      }
    if (!right) await card.evaluate((form) => form.querySelector('.both button[aria-label^=Down]:not(:disabled)').click());
  }
  return one.kind;
}
