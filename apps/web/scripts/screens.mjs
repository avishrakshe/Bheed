/**
 * Captures real screens of the Bheed app for the website's phone frames, by driving the planner
 * in headless Chrome at a phone's size (360 x 760, 2x pixels) through the DevTools protocol.
 *
 * Start the app first (pnpm dev), then:
 *
 *   node scripts/screens.mjs [app-url] [chrome-path]
 *
 * Writes public/screens/{explore,place,plan,map,reels,report}.webp.
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'public', 'screens');
const APP = process.argv[2] ?? 'http://localhost:3000/app/';
const CHROME =
  process.argv[3] ??
  process.env.CHROME ??
  (process.platform === 'win32'
    ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
    : 'google-chrome');
const PORT = 9333;
/** Vadodara, the app's default city, so "My current location" is inside it. */
const HERE = { latitude: 22.3072, longitude: 73.1812, accuracy: 30 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = await mkdtemp(join(tmpdir(), 'bheed-screens-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--hide-scrollbars',
    // Keep the Instagram player's frame in the page's process, so the phone emulation reaches it.
    '--disable-site-isolation-trials',
    '--disable-features=IsolateOrigins,site-per-process',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function pageSocket() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error('Chrome did not start.');
}

const ws = new WebSocket(await pageSocket());
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let nextId = 1;
const waiting = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  const done = waiting.get(msg.id);
  if (!done) return;
  waiting.delete(msg.id);
  if (msg.error) done.reject(new Error(msg.error.message));
  else done.resolve(msg.result);
};
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
}
async function run(expression) {
  const res = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result.value;
}

/** Waits until the expression is truthy in the page. */
async function until(expression, what, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await run(`Boolean(${expression})`)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}.`);
}

/** Clicks the first button or link whose visible text or label contains the text. */
async function tap(text) {
  const ok = await run(`(() => {
    const t = ${JSON.stringify(text)};
    const el = [...document.querySelectorAll('button, a, [role="button"], label')].find((e) =>
      ((e.getAttribute('aria-label') || '') + ' ' + e.textContent).includes(t) && e.offsetParent !== null);
    if (!el) return false;
    el.scrollIntoView({ block: 'center' });
    el.click();
    return true;
  })()`);
  if (!ok) throw new Error(`Nothing to tap for "${text}".`);
  await sleep(700);
}

/** Waits for every visible image to finish, then for paint to settle. */
async function settle(ms = 1200) {
  await run(`Promise.all([...document.images].filter((i) => !i.complete).map((i) =>
    new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); })))`);
  await sleep(ms);
}

async function shoot(name, { top = true } = {}) {
  if (top) await run('window.scrollTo(0, 0)');
  // The dev server's own badge is not part of the app.
  await run(`document.querySelectorAll('nextjs-portal').forEach((e) => e.remove())`);
  await settle();
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 86 });
  await writeFile(join(OUT, `${name}.webp`), Buffer.from(data, 'base64'));
  console.log(`  ${name}.webp`);
}

try {
  await mkdir(OUT, { recursive: true });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 360,
    height: 760,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setUserAgentOverride', {
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  });
  await send('Browser.grantPermissions', {
    origin: new URL(APP).origin,
    permissions: ['geolocation'],
  });
  await send('Emulation.setGeolocationOverride', HERE);

  // Skip the first-run cards: the screens are what people see after them.
  await send('Page.navigate', { url: APP });
  await until('document.readyState === "complete"', 'the app to load');
  await run(`localStorage.setItem('bheed.onboarded', '1')`);
  await send('Page.navigate', { url: APP });
  console.log(`Capturing ${APP}`);

  // Explore: the city's places, with how full each is right now.
  await until('document.querySelectorAll("[class*=placeCard]").length > 2', 'the places');
  await shoot('explore');

  // A place page, with its crowd through the day.
  await run(`[...document.querySelectorAll('[class*=placeCard]')][0].click()`);
  await until(`document.body.textContent.includes('Plan a trip here')`, 'the place page');
  await shoot('place');

  // Plan: from here to that place, for this evening.
  await tap('Plan a trip here');
  await until(`document.body.textContent.includes('Find my journey')`, 'the planner');
  // From a named stop (no location needed), leaving at 6 PM.
  const picked = await run(`(() => {
    const choose = (want) => {
      for (const select of document.querySelectorAll('select')) {
        const option = [...select.options].find((o) => o.textContent.trim() === want || o.value === want);
        if (!option) continue;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, option.value);
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      return false;
    };
    return [choose('Alkapuri'), choose('18:00')];
  })()`);
  if (!picked.every(Boolean)) throw new Error(`Could not set the trip (${picked}).`);
  await sleep(800);
  await tap('Find my journey');
  await until(
    `!document.body.textContent.includes('Find my journey') || document.querySelector('[role=alert]')`,
    'the journey answer',
    30000,
  );
  await shoot('plan');

  // The crowd map.
  await tap('Map');
  await until('document.querySelector("canvas")', 'the map');
  await sleep(5000); // Tiles.
  await shoot('map');

  // Reels.
  await tap('Reels');
  await sleep(8000); // The Instagram player loads and sizes itself.
  await shoot('reels');

  // Report how full it is.
  await tap('More');
  await tap('Report');
  await until(
    `document.body.textContent.includes('How crowded is it right now?')`,
    'the report form',
  );
  await shoot('report');
} catch (error) {
  // What the page looked like when it went wrong, to see why.
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(tmpdir(), 'bheed-screens-failed.png'), Buffer.from(data, 'base64'));
  console.error(`Failed; the screen is in ${join(tmpdir(), 'bheed-screens-failed.png')}`);
  console.error(`Page text: ${(await run('document.body.innerText')).slice(0, 600)}`);
  process.exitCode = 1;
  throw error;
} finally {
  ws.close();
  chrome.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
