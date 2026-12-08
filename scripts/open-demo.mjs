import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "msedge",
  headless: false,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
console.log("FORGE demo opened in Microsoft Edge.");

// Keep the headed browser session alive until the user is finished viewing it.
await new Promise(() => {});
