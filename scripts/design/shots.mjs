// Takes the pictures of the plan flow; the design flow opens the prototype itself. usage: node scripts/design/shots.mjs
// Needs Google Chrome and playwright-core (or PLAYWRIGHT_CORE=<its folder>).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_CORE ?? 'playwright-core',
);
const design = new URL('../../docs/design/', import.meta.url);
const NODES = Object.entries({
  home: 'home',
  strategies: 'strategies',
  month: 'month',
  canary: 'canary',
  s: 's/GTAA',
  rules: 's/GTAA?detail=rules',
  e: 'e/SPY',
  watch: 'watch',
}).map(([id, to]) => ({ id, to }));
const SIZES = { pc: [1440, 900] };
mkdirSync(new URL('shots', design), { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
let bad = 0;
await Promise.all(
  Object.entries(SIZES).flatMap(([size, [width, height]]) =>
    ['ko'].map(async (lang) => {
      const page = await browser.newPage({ viewport: { width, height } });
      page.on('pageerror', (error) => {
        bad++;
        console.error(size, lang, String(error));
      });
      for (const { id, to } of NODES) {
        await page.goto(`${new URL('app.html', design)}?${id}#/${lang}/${to}`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);
        await page.screenshot({
          path: new URL(`shots/${id}-${size}-${lang}.jpg`, design).pathname,
          type: 'jpeg',
          quality: 82,
        });
      }
    }),
  ),
);
await browser.close();
if (bad) process.exit(1);
