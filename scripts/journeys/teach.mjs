// A teacher writes a lesson, puts questions of all seven kinds into it, plans classes and looks into the class book.
export default async function ({ check, door, sleep }) {
  const mariam = await door('teach', { name: 'mariam', width: 1440, height: 900 });
  const { page, press, sees, gone, type, key, text, ask } = mariam;
  await sees('Mariam', 'h1');
  const home = await ask('GET', '/api/teach/home');
  const { id } = home.courses[0];
  const course = () => ask('GET', `/api/teach/courses/${id}`);
  await press('The moon and the sky', 'nav a');
  await sees('Half of it is always lit', 'aside');

  // ---- a lesson
  await press('New lesson');
  await sees('A new lesson', 'aside');
  await mariam.until('the title to be selected', () => document.activeElement?.id === 'lesson-title');
  await page.keyboard.type('Months on other planets');
  await page.focus('textarea');
  await page.keyboard.type('Mars has two moons.\nOne of them goes around it three times a day');
  await press('Heading', '.tools button');
  await page.keyboard.press('End');
  await page.keyboard.type('\n\nA month there is shorter than a day.');
  await press('Figure', '.pick button');
  await press('3', '.figures button');
  await mariam.until('the figure in the lesson', () => document.querySelector('.read figure img'));
  check((await text('.read')).includes('One of them goes around it'), 'the lesson stands next to the text while it is written');
  await sees('Saved at', '.state');
  let made = (await course()).lessons.at(-1);
  check(
    made.title === 'Months on other planets' && made.body.includes('# One of them') && made.body.includes('! 3 |'),
    'it was saved without a button',
  );
  await page.focus('textarea');
  await page.keyboard.down('Control');
  await key('z');
  await page.keyboard.up('Control');
  await mariam.until('the figure to be taken back', () => !document.querySelector('.read figure'));
  check(true, 'Ctrl+Z takes back what the toolbar has done');
  await page.evaluate(() => {
    const area = document.querySelector('textarea');
    const at = area.value.indexOf('shorter');
    area.focus();
    area.setSelectionRange(at, at + 7);
  });
  await page.keyboard.down('Control');
  await key('b');
  await page.keyboard.up('Control');
  await sees('shorter', '.read strong');
  await mariam.picture('teach-lesson');

  // ---- questions of every kind
  const ask_ = async (kind, fill, answer) => {
    await press('New question');
    await press(kind, '.kinds label');
    await type('Question', `About ${kind.toLowerCase()}?`);
    await fill();
    await type('Why it is so', 'Because it was seen.');
    await answer();
    await sees('Right', '.seen .outcome');
    await press('Put it in');
    await gone('Put it in', 'dialog');
    await sees(`About ${kind.toLowerCase()}?`, '.all');
  };
  /** Brings the rows into this order with their buttons. */
  const sort = async (...names) => {
    const rows = () => page.$$eval('.seen ol .grip span', (all) => all.map((one) => one.innerText.trim()));
    for (const [n, name] of names.entries()) while ((await rows()).indexOf(name) > n) await press(`Up: ${name}`, '.seen button');
  };
  const lines = async (name, all) => {
    for (const [i, line] of all.entries()) await type(`${name} ${i + 1}`, line);
  };
  await ask_(
    'One answer',
    async () => {
      await lines('Answer', ['Two', 'One', 'None']);
      await page.click('input[aria-label="Answer 1 is right"]');
    },
    async () => {
      await press('C', '.seen .options button');
      await press('Answer', '.seen .foot button');
    },
  );
  await ask_(
    'Several answers',
    async () => {
      await lines('Answer', ['Phobos', 'Deimos', 'Titan']);
      await page.click('input[aria-label="Answer 1 is right"]');
      await page.click('input[aria-label="Answer 2 is right"]');
    },
    async () => {
      for (const name of ['Phobos', 'Deimos'])
        await page.evaluate(
          (n) => [...document.querySelectorAll('.seen .options button')].find((one) => one.innerText.includes(n)).click(),
          name,
        );
      await press('Answer', '.seen .foot button');
    },
  );
  await ask_(
    'A number',
    async () => {
      await type('The number', '7,65');
      await type('Give or take', '0.1');
      await type('Unit', 'hours');
    },
    async () => {
      await page.click('.seen input');
      await page.keyboard.type('7.6');
      await key('Enter');
    },
  );
  await ask_(
    'A word',
    () => lines('Word', ['Phobos']),
    async () => {
      await page.click('.seen input');
      await page.keyboard.type('phobos');
      await key('Enter');
    },
  );
  await ask_(
    'An order',
    async () => {
      // A list from somewhere else falls into its lines.
      await page.focus('input[aria-label="Row 1"]');
      await page.evaluate(() => {
        const data = new DataTransfer();
        data.setData('text', '1. Phobos\n2. Deimos\n3. The moon');
        document.activeElement.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
        );
      });
    },
    async () => {
      await sort('Phobos', 'Deimos', 'The moon');
      await press('Answer', '.seen .foot button');
    },
  );
  await ask_(
    'Pairs',
    async () => {
      await lines('Left', ['Mars', 'Earth', 'Venus']);
      await lines('Right', ['two', 'one', 'none']);
    },
    async () => {
      await sort('two', 'one', 'none');
      await press('Answer', '.seen .foot button');
    },
  );
  const touch = async (part, x, y) => {
    const box = await (await page.$(part)).boundingBox();
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  };
  await ask_(
    'A place on the chart',
    async () => {
      await page.$eval('.spot button', (one) => one.scrollIntoView({ block: 'center' }));
      await touch('.spot button', 0.3, 0.8);
    },
    async () => {
      await page.$eval('.seen .place', (one) => one.scrollIntoView({ block: 'center' }));
      await sleep(200);
      await touch('.seen .place', 0.32, 0.79);
      await press('Answer', '.seen .foot button');
    },
  );
  made = (await course()).lessons.at(-1);
  check(
    made.questions.map((one) => one.kind).join() === 'one,many,number,word,order,pairs,place',
    `seven questions, one of each kind: ${made.questions.length}`,
  );
  check(
    made.questions[0].right === 0 && made.questions[2].right === 7.65 && made.questions[4].items[2] === 'The moon',
    'they were kept as they were written',
  );

  // ---- changing and deleting them
  await page.evaluate(() => document.querySelector('.all article button').click());
  await type('Question', 'How many moons has Mars?');
  await press('Save it');
  await sees('How many moons has Mars?', '.all');
  await page.evaluate(() => document.querySelector('.all article [aria-label^="Delete"]').click());
  await press('Delete it');
  await gone('How many moons has Mars?', '.all');
  check((await course()).lessons.at(-1).questions.length === 6, 'a question can be changed and deleted');

  // ---- the order of the lessons
  await page.focus('aside li:last-child .grip');
  await key('ArrowUp');
  await sleep(500);
  check((await course()).lessons.at(-2).title === 'Months on other planets', 'a lesson moves with the arrow keys');
  const [from, to] = await page.$$eval('aside li', (all) =>
    [all.at(-2), all[0]].map((one) =>
      (({ x, y, width, height }) => ({ x: x + width - 14, y: y + height / 2 }))(one.getBoundingClientRect()),
    ),
  );
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(from.x, from.y + ((to.y - from.y) * i) / 8);
  await page.mouse.up();
  await sleep(500);
  check((await course()).lessons[0].title === 'Months on other planets', 'and it can be dragged to the top');
  await press('Months on other planets', 'aside .open span');
  await press('Delete this lesson');
  await press('Delete it');
  await gone('Months on other planets', 'aside');
  check((await course()).lessons.length === 5, 'a lesson can be deleted');

  // ---- classes
  await press('Plan a class');
  await type('Title', 'Months on Mars');
  await press('Plan it');
  await gone('Plan it', 'dialog');
  await press('Classes', 'nav a');
  await sees('Months on Mars', '.classes');
  await page.evaluate(() =>
    [...document.querySelectorAll('.classes li')]
      .find((one) => one.innerText.includes('Months on Mars'))
      .querySelector('.btn.light')
      .click(),
  );
  await type('Minutes', '25');
  await press('Move it');
  await sees('25 minutes', '.classes');
  await page.evaluate(() =>
    [...document.querySelectorAll('.classes li')]
      .find((one) => one.innerText.includes('Months on Mars'))
      .querySelector('.btn.bare')
      .click(),
  );
  await press('Cancel it');
  await gone('Months on Mars', '.classes');
  check(true, 'a class is planned, moved and cancelled');

  // ---- the class book
  await press('Learners', 'nav a');
  await sees('Where most of them go wrong');
  const all = await mariam.count('.book tbody tr');
  await press('Need a word');
  const some = await mariam.count('.book tbody tr');
  check(some > 0 && some < all, `${some} of ${all} learners need a word`);
  await press('All');
  await press('Learner', 'th button');
  const names = await page.$$eval('.book .who', (cells) => cells.map((one) => one.innerText.split('\n')[0].trim()));
  check(names.join() === [...names].sort((a, b) => a.localeCompare(b)).join(), 'sorted by name');
  await type('Find a learner', 'noor');
  check((await mariam.count('.book tbody tr')) === 1, 'one learner is found by name');
  await mariam.picture('teach-book');
  await page.click('.line button');
  await mariam.until('the sentence to be selected', () => document.activeElement?.id === 'line');
  await page.keyboard.type('Why it grows.');
  await key('Enter');
  await sees('Why it grows.', '.line');
  check((await course()).line === 'Why it grows.', 'the sentence about the course is changed');
}
