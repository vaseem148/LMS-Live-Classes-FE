// What a phone has to load before it shows the start page, and what comes afterwards.
export default async function ({ check, look }) {
  const guest = await look('guest', null, { width: 390, height: 844 });
  const { page, until, go } = guest;
  const line = await page.createCDPSession();
  await line.send('Network.enable');
  await line.send('Network.setCacheDisabled', { cacheDisabled: true });
  const parts = new Map();
  line.on('Network.responseReceived', ({ requestId, type, response }) =>
    parts.set(requestId, { type, url: new URL(response.url).pathname, bytes: 0 }),
  );
  line.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    if (parts.has(requestId)) parts.get(requestId).bytes = encodedDataLength;
  });
  await go('/');
  await until('the board', () => document.querySelector('.open canvas'));
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 6000 }).catch(() => {});

  if (process.env.EACH)
    for (const { type, bytes, url } of [...parts.values()].sort((a, b) => b.bytes - a.bytes))
      console.log(`     ${(bytes / 1000).toFixed(1).padStart(8)} KB  ${type.padEnd(11)} ${url}`);
  const kinds = new Map();
  for (const { type, bytes, url } of parts.values()) {
    const kind = url.startsWith('/api/')
      ? 'the class that is on'
      : ({ Document: 'page', Script: 'scripts', Stylesheet: 'styles', Font: 'fonts', Image: 'pictures' }[type] ?? type);
    const known = kinds.get(kind) ?? { files: 0, bytes: 0 };
    kinds.set(kind, { files: known.files + 1, bytes: known.bytes + bytes });
  }
  for (const [kind, { files, bytes }] of kinds)
    console.log(`     ${kind.padEnd(22)} ${String(files).padStart(3)} files ${(bytes / 1000).toFixed(1).padStart(8)} KB`);
  const all = [...kinds.values()].reduce((sum, one) => sum + one.bytes, 0);
  check(kinds.get('scripts').bytes < 120_000, `the scripts have ${Math.round(kinds.get('scripts').bytes / 1000)} KB`);
  const open = kinds.get('the class that is on').bytes;
  check(
    all - open < 500_000 && open < 600_000,
    `everything together has ${Math.round(all / 1000)} KB, and half of it is the class`,
  );

  // The first page of all waits for the browser as well. This window has loaded nothing yet either, but the browser is there.
  const next = await look('next', '/', { width: 390, height: 844 });
  await next.until('the class', () => document.querySelector('.open .what h2'));
  const at = await next.page.evaluate(
    () =>
      new Promise((done) =>
        new PerformanceObserver((list) =>
          done([performance.getEntriesByName('first-contentful-paint')[0].startTime, list.getEntries().at(-1).startTime]),
        ).observe({
          type: 'largest-contentful-paint',
          buffered: true,
        }),
      ),
  );
  console.log(`     words after ${Math.round(at[0])} ms and the largest part after ${Math.round(at[1])} ms, from this computer`);
}
