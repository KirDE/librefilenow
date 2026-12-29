// Usage: node scripts/preview-shots.mjs <outDir> <prefix> <theme> <WxH> <route...>
// Captures app routes with a mocked Tauri backend. Needs `pnpm dev` running on :1420.
// Set MOCK_STATE=populated for a fictional queue and history, MOCK_LANG=es for another language.
import { chromium } from "playwright";
import { buildTauriMockInitScript } from "./lint-ui.mjs";

const [outDir, prefix, theme, size, ...routes] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
await Promise.all(
  routes.map(async (route) => {
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addInitScript(buildTauriMockInitScript(theme, { state: process.env.MOCK_STATE, language: process.env.MOCK_LANG }));
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log(`[${route}] ${e.message}`));
    await page.goto(`http://localhost:1420${route}`, { timeout: 45000 });
    await page.locator("#main-content").waitFor({ timeout: 45000 });
    await page.waitForTimeout(1500);
    const name = route === "/" ? "home" : route.slice(1).replace(/[^a-z0-9-]+/gi, "_");
    await page.screenshot({ path: `${outDir}/${prefix}-${name}-${theme}-${size}.png` });
    await context.close();
  }),
);
await browser.close();
