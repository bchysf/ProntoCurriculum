import 'server-only';
import type { Browser } from 'puppeteer-core';

/* On Vercel: the serverless Chromium build. Locally: the installed Chrome
   (override with CHROME_PATH). The browser is reused across requests on a
   warm instance. */
let browserPromise: Promise<Browser> | null = null;

const LOCAL_CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[];

async function launch(): Promise<Browser> {
  const puppeteer = await import('puppeteer-core');
  if (process.env.VERCEL) {
    const chromium = (await import('@sparticuz/chromium')).default;
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
      defaultViewport: { width: 794, height: 1123 },
    });
  }
  const { existsSync } = await import('node:fs');
  const exe = LOCAL_CHROME.find((p) => existsSync(p));
  if (!exe) throw new Error('No local Chrome found; set CHROME_PATH');
  return puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--font-render-hinting=none'], defaultViewport: { width: 794, height: 1123 } });
}

export async function getBrowser() {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    if (b?.connected) return b;
  }
  browserPromise = launch();
  return browserPromise;
}

/** Opens `url`, waits for the document to finish paginating, prints A4. */
export async function printPdf(url: string): Promise<Uint8Array> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 25_000 });
    await page.waitForSelector('[data-print-ready="1"]', { timeout: 15_000 });
    await page.emulateMediaType('print');
    return await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  } finally {
    await page.close().catch(() => {});
  }
}
