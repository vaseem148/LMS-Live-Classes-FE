// The school as somebody finds it who walks past: the open class, the board that remembers, the three doors, and a cellar
// without a network.
export default async function ({ check, look, door, cable, sleep, port }) {
  const wire = await cable(port + 1);
  const guest = await look('guest', '/', { width: 1440, height: 900, from: wire.web });
  const { page, press, sees, until, type } = guest;

  // ---- the class that is on
  await sees('behind', '.open .how');
  const behind = () =>
    page.$eval('.open .how b', (b) =>
      (/(\d+):(\d+)/.exec(b.innerText) ?? [0, 0, 0]).slice(1).reduce((sum, n) => sum * 60 + Number(n), 0),
    );
  const first = await behind();
  const began = Date.now();
  while ((await behind()) > first - 2 && Date.now() < began + 20_000) await sleep(200);
  const then = await behind();
  const ran = Math.round((Date.now() - began) / 1000);
  check(then <= first - 2, `the clock of a guest runs to meet the others: ${first} s behind, and ${then} after ${ran} s`);
  const comes = (seconds) =>
    page.$eval(
      '.open input[type=range]',
      (range, value) => {
        range.value = value;
        range.dispatchEvent(new Event('input'));
        range.dispatchEvent(new Event('change'));
      },
      seconds,
    );
  // Where the teacher does not pause for a moment, five seconds take eight or nine to catch up with.
  await comes(5);
  const came = Date.now();
  await sees('You are there', '.open .how');
  const took = Math.round((Date.now() - came) / 1000);
  check(took < 15, `who comes 5 s late is with the others after ${took} s`);
  await press('Turn on the voice');
  await sees('The voice is on', '.open .acts');

  // ---- the board that remembers
  await page.$eval('.remembers', (part) => part.scrollIntoView({ block: 'center' }));
  await until(
    'the other board',
    () => document.querySelector('.remembers canvas') && document.querySelector('.remembers blockquote'),
  );
  await sleep(600);
  const box = await (await page.$('.remembers canvas')).boundingBox();
  const said = new Set();
  for (let y = 0.1; y < 0.95; y += 0.09)
    for (let x = 0.05; x < 0.97; x += 0.07) {
      await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
      said.add(await guest.text('.remembers blockquote p'));
    }
  check(said.size >= 5, `whoever moves over the board reads ${said.size} sentences`);
  await press('Hear it');
  await sees('Stop', '.remembers .acts');
  await sees('Turn on the voice', '.open .acts');
  await sees('Hear it', '.remembers .acts');
  check(true, 'a sentence can be heard. The class is quiet in the meantime, and it stops by itself');

  // ---- a certificate that nobody can improve
  await page.$eval('.signed', (part) => part.scrollIntoView({ block: 'center' }));
  await type('Points', '100');
  await sees('The school has never signed this', '.signed');
  await press('As it was');
  await sees('Signed by the school, exactly like this', '.signed');
  check(true, 'a hundred points are not signed by anybody');

  // ---- sitting down
  const title = await guest.text('.open h2');
  await press('Sit down in this class');
  await until('the class', () => /^\/learn\/classes\/\d+$/.test(location.pathname) && document.querySelector('.slate canvas'));
  check((await guest.text('header h1')) === title, `“${title}” goes on in a school of their own`);

  // ---- three doors
  const names = { learn: 'Noor', teach: 'Mariam', office: '' };
  await Promise.all(
    Object.entries(names).map(async ([site, name]) => {
      const one = await look(site, `/${site}/enter`);
      await one.press('Fill it in');
      await one.press('Come in');
      await one.until('the first page', (path) => location.pathname === path && document.querySelector('main h1'), `/${site}`);
      const other = await one.ask('GET', `/api/${site === 'learn' ? 'teach' : 'learn'}/home`);
      check(
        (await one.text('main h1')).includes(name) && other.status === 401,
        `the door ${site} leads to ${await one.text('main h1')}, and nowhere else`,
      );
    }),
  );
  const missing = await look('missing', '/learners/of/the/month');
  check((await missing.text('main h1')).length > 5, `an address that is not there says: ${await missing.text('main h1')}`);

  // ---- a cellar
  const { certificates } = await (await door('learn', { name: 'noor' })).ask('GET', '/api/learn/certificates');
  const { code } = certificates[0];
  await guest.go('/check');
  await until(
    'the app to be kept',
    async () =>
      !!(await navigator.serviceWorker.ready).active && (await caches.keys()).some((name) => /sabbura-(?!charts)/.test(name)),
  );
  wire.cut();
  await sleep(300);
  await guest.go('/check');
  await sees('Is a certificate genuine?', '.says');
  await guest.go(`/check#${code}`);
  await page.reload();
  await sees('This is genuine', '.says');
  await sees('could not be asked', '.says');
  await type('Name', 'Somebody Else');
  await sees('Now it is worth nothing', '.says');
  check(true, 'without a network a certificate is still checked, and still nobody can cheat');
  await guest.picture('open-cellar');
}
