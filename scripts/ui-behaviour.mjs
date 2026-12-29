#!/usr/bin/env node
/**
 * Behaviour checks of the interface in a real browser, with the mocked backend.
 * They cover what unit tests cannot see: focus, keyboard, layout and real clicks.
 *
 * Usage: node scripts/ui-behaviour.mjs [part of a check's name]
 * Needs the dev server on :1420 (`pnpm dev`). Set UI_BASE for another address.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { buildTauriMockInitScript } from "./lint-ui.mjs";

const BASE = process.env.UI_BASE ?? "http://localhost:1420";
const WORKERS = 4;
const require = createRequire(import.meta.url);
const axeSource = () => readFileSync(createRequire(require.resolve("lintapple")).resolve("axe-core/axe.min.js"), "utf8");

/** Records every backend call and lets a check answer some of them itself. */
const RECORDER = `(() => {
  const real = window.__TAURI_INTERNALS__.invoke;
  window.__calls = [];
  window.__answers = {};
  window.__TAURI_INTERNALS__.invoke = async (cmd, args) => {
    window.__calls.push({ cmd, args });
    return cmd in window.__answers ? window.__answers[cmd](args) : real(cmd, args);
  };
})()`;

const checks = [];
const check = (name, options, run) => checks.push({ name, options, run });

const calls = (page, cmd) => page.evaluate((c) => window.__calls.filter((x) => x.cmd === c).map((x) => x.args), cmd);
const emit = (page, event, payload) => page.evaluate(([e, p]) => window.__LIBREGET_MOCK__.emit(e, p), [event, payload]);
const focused = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);
const VIDEO = "https://www.youtube.com/watch?v=sample";
const field = (page) => page.locator("#home-link");
const paste = (page, text) =>
  field(page).evaluate((el, value) => {
    const data = new DataTransfer();
    data.setData("text", value);
    el.focus();
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    if (el.dispatchEvent(event)) {
      el.value = value.replace(/\n/g, "");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, text);
const downloadButton = (page) => page.locator(".panel-column .btn-primary.btn-xl");
const openPalette = async (page) => {
  await page.keyboard.press("Control+k");
  await page.locator(".mac-command-input").waitFor();
};

for (const size of ["1100x720", "800x560", "390x844"]) {
  check(`advanced form is clear of the halftone at ${size}`, { size, theme: "light" }, async (page) => {
    await page.locator("[data-home-more]").click();
    await page.locator(".more-menu [role=menuitem]").nth(2).click();
    await page.locator("#adv-args").waitFor();
    await page.waitForTimeout(1200);
    const inked = await page.evaluate(() => {
      const canvas = document.querySelector("canvas.halftone");
      const base = canvas.getBoundingClientRect();
      const scale = canvas.width / base.width;
      const context = canvas.getContext("2d");
      let count = 0;
      for (const el of document.querySelectorAll(".home .scroll :is(input, textarea, button, label, h2, .field-hint)")) {
        const r = el.getBoundingClientRect();
        const x = Math.max(0, r.left - base.left), y = Math.max(0, r.top - base.top);
        const w = Math.min(r.right, base.right) - base.left - x, h = Math.min(r.bottom, base.bottom) - base.top - y;
        if (w < 1 || h < 1) continue;
        const { data } = context.getImageData(x * scale, y * scale, w * scale, h * scale);
        for (let i = 3; i < data.length; i += 4) if (data[i] > 40) count++;
      }
      return count;
    });
    assert.equal(inked, 0, "ink under the form");
  });
}

check("palette download applies rules and the saved account", {}, async (page) => {
  await page.evaluate(() => {
    window.__answers.preview_rule_match = () => ({ name: "Videos", then: { output_dir: "D:\\Videos", quality: null } });
    window.__answers.cookies_accounts_for_url = () => ({
      domain: "youtube.com",
      accounts: [
        { slug: "old", alias: "Old", captured_at_ms: 1, cookie_count: 2, last_used_at_ms: 1 },
        { slug: "work", alias: "Work", captured_at_ms: 1, cookie_count: 2, last_used_at_ms: 9 },
      ],
    });
  });
  await openPalette(page);
  await page.keyboard.type(VIDEO);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__calls.some((c) => c.cmd === "download_from_url"));
  const [sent] = await calls(page, "download_from_url");
  assert.equal(sent.outputDir, "D:\\Videos");
  assert.equal(sent.cookieSlug, "work");
});

check("two pasted magnets stay two links, also after leaving Home", {}, async (page) => {
  await paste(page, "magnet:?xt=urn:btih:aaa&dn=one\nmagnet:?xt=urn:btih:bbb&dn=two");
  await page.locator(".batch-links li").nth(1).waitFor({ timeout: 4000 });
  await page.locator('a[href="/downloads"]:visible').first().click();
  await page.waitForURL("**/downloads");
  await page.locator('a[href="/"]:visible').first().click();
  await page.locator(".batch-links li").nth(1).waitFor({ timeout: 4000 });
});

check("running rows draw their speed and finished rows keep log and command", { route: "/downloads", state: "populated" }, async (page) => {
  const queue = await page.evaluate(() => window.__LIBREGET_MOCK__.fixtures.queue);
  const command = { program: "yt-dlp", args: [], display: "yt-dlp sample", attempt: 1, max_attempts: 1, connections: 1, engine: "yt-dlp", overridden: false };
  const withCommand = queue.map((q) => (q.id === 107 ? { ...q, command } : q));
  for (let i = 0; i < 4; i++) {
    await emit(page, "queue-state-update", withCommand.map((q) => ({ ...q, speed_bytes_per_sec: q.speed_bytes_per_sec * (1 + i / 4) })));
    await page.waitForTimeout(300);
  }
  assert.ok((await page.locator('.item[data-status="downloading"] .speed-line path').count()) >= 2, "speed lines");
  await page.evaluate(() => (window.__answers.get_download_log = () => ["[info] sample log line"]));
  const row = page.locator('.item[data-status="complete"]').first();
  await row.locator('[aria-haspopup="menu"]').click();
  await row.locator('[role=menuitem][data-action="details"]').click();
  await row.getByText("[info] sample log line").waitFor({ timeout: 3000 });
  await row.getByText("yt-dlp sample").waitFor({ timeout: 3000 });
});

check("a batch can be downloaded without sound", {}, async (page) => {
  await paste(page, `${VIDEO}1\n${VIDEO}2`);
  await page.locator(".batch summary").click();
  await page.locator(".batch .segmented-btn").nth(2).click();
  await page.locator(".batch .btn-pill").nth(4).click();
  await downloadButton(page).click();
  await page.waitForFunction(() => window.__calls.filter((c) => c.cmd === "download_from_url").length === 2);
  for (const sent of await calls(page, "download_from_url")) {
    assert.equal(sent.downloadMode, "mute");
    assert.equal(sent.quality, "720p");
  }
});

check("the mode used last wins over an earlier preset", {}, async (page) => {
  await page.locator(".presets .pick").first().click();
  await field(page).fill(VIDEO);
  await downloadButton(page).waitFor();
  await page.locator(".options-panel > summary").first().click();
  await page.locator(".options-content .segmented-btn").nth(1).click();
  await downloadButton(page).click();
  await page.waitForFunction(() => window.__calls.some((c) => c.cmd === "download_from_url"));
  await page.waitForTimeout(300);
  await field(page).fill(`${VIDEO}2`);
  await downloadButton(page).waitFor();
  assert.equal(await page.locator(".presets .pick[aria-pressed=true]").innerText(), await page.locator(".presets .pick").nth(2).innerText());
});

check("video tools window takes focus, closes with Escape and gives focus back", { route: "/downloads", state: "populated" }, async (page) => {
  const row = page.locator('.item[data-status="complete"]').first();
  await row.locator('[aria-haspopup="menu"]').click();
  await row.locator('[role=menuitem][data-action="edit"]').click();
  const dialog = page.locator("[role=dialog]:visible, dialog[open]").first();
  await dialog.waitFor();
  assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)), "focus inside");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", timeout: 2000 });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-haspopup")), "menu");
});

for (const language of ["en", "es"]) {
  check(`phone tabs all fit and show where you are (${language})`, { route: "/telegram", size: "390x844", language }, async (page) => {
    const bar = await page.locator(".tab-bar").evaluate((el) => ({
      overflow: el.scrollWidth - el.clientWidth,
      items: [...el.querySelectorAll("a, button")].map((i) => {
        const r = i.getBoundingClientRect();
        const label = i.querySelector(".mac-nav-label");
        return { inView: r.left >= 0 && r.right <= innerWidth, cut: label.scrollWidth > label.clientWidth };
      }),
      current: el.querySelectorAll(".active").length,
    }));
    assert.equal(bar.items.length, 5);
    assert.ok(bar.overflow <= 0 && bar.items.every((i) => i.inView && !i.cut), JSON.stringify(bar));
    assert.equal(bar.current, 1);
    await page.locator(".tab-bar button").click();
    await page.locator('dialog[open] a[href="/telegram"][aria-current=page]').waitFor();
    await page.locator('dialog[open] a[href="/convert"]').click();
    await page.waitForURL("**/convert");
    await page.locator("dialog[open]").waitFor({ state: "hidden", timeout: 2000 });
  });
}

check("pinned and recent tools name their site, also in the palette", { route: "/tools" }, async (page) => {
  await page.evaluate(() => localStorage.setItem("libreget.tools.shelf", JSON.stringify({ pinned: ["ig-download"], recent: ["x-download"] })));
  await page.reload();
  await page.locator(".shelf").waitFor();
  assert.deepEqual(await page.locator(".shelf [data-tool-link] .site").allInnerTexts(), ["Instagram", "X / Twitter"]);
  await openPalette(page);
  await page.keyboard.type("instagram");
  await page.waitForTimeout(200);
  assert.ok((await page.locator(".mac-command-item-detail").allInnerTexts()).includes("Instagram"));
});

check("palette announces its row, keeps Tab and gives focus back", {}, async (page) => {
  await field(page).focus();
  await openPalette(page);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(100);
  const active = await page.evaluate(() => document.getElementById(document.activeElement.getAttribute("aria-activedescendant") ?? "")?.getAttribute("aria-selected"));
  assert.equal(active, "true");
  for (const key of ["Tab", "Shift+Tab", "Shift+Tab"]) await page.keyboard.press(key);
  assert.ok((await focused(page)).includes("mac-command-input"));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  assert.equal(await focused(page), "home-link");
});

check("theme gallery moves with the arrow keys", { route: "/settings?tab=appearance" }, async (page) => {
  const options = page.locator(".gallery [role=radio]");
  await options.first().waitFor();
  assert.equal(await page.locator('.gallery [role=radio][tabindex="0"]').count(), 1);
  await page.locator(".gallery [aria-checked=true]").focus();
  const before = await page.locator(".gallery [aria-checked=true]").innerText();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ checked: document.activeElement.getAttribute("aria-checked"), text: document.activeElement.innerText }));
  assert.equal(after.checked, "true");
  assert.notEqual(after.text, before);
});

check("row menu moves with the arrow keys", { route: "/downloads", state: "populated" }, async (page) => {
  const trigger = page.locator('.item[data-status="complete"] [aria-haspopup="menu"]').first();
  await trigger.focus();
  await page.keyboard.press("Enter");
  const role = () => page.evaluate(() => [document.activeElement.getAttribute("role"), document.activeElement.dataset.action]);
  await page.waitForTimeout(100);
  const [, first] = await role();
  await page.keyboard.press("ArrowDown");
  const [kind, second] = await role();
  assert.equal(kind, "menuitem");
  assert.notEqual(second, first);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-haspopup")), "menu");
});

check("a finished download is announced under the field, not over the print", { state: "populated" }, async (page) => {
  const queue = await page.evaluate(() => window.__LIBREGET_MOCK__.fixtures.queue);
  await page.waitForTimeout(400);
  await emit(page, "queue-state-update", queue.map((q) => (q.id === 101 ? { ...q, percent: 100, status: { type: "Complete", data: { success: true } } } : q)));
  await page.locator(".status").getByText("tidal power").waitFor({ timeout: 3000 });
  assert.equal(await page.locator(".toast").count(), 0);
});

check("a finished download still shows a notice on other pages", { route: "/tools", state: "populated" }, async (page) => {
  const queue = await page.evaluate(() => window.__LIBREGET_MOCK__.fixtures.queue);
  await page.waitForTimeout(400);
  await emit(page, "queue-state-update", queue.map((q) => (q.id === 101 ? { ...q, percent: 100, status: { type: "Complete", data: { success: true } } } : q)));
  await page.locator(".toast").getByText("tidal power").waitFor({ timeout: 3000 });
});

check("download rows say each thing once", { route: "/downloads", state: "populated" }, async (page) => {
  const row = page.locator('.item[data-status="downloading"]').first();
  await row.waitFor();
  assert.ok(!(await row.innerText()).includes("Downloading"), await row.innerText());
  assert.equal(await row.locator("ol").count(), 0);
  assert.ok((await row.boundingBox()).height < 150, "row height");
  await row.locator("button[aria-expanded]").click();
  await row.locator("ol").waitFor();
  const badge = await page.locator(".mac-nav-badge.live").first().innerText();
  const tab = await page.locator(".mac-titlebar-center button").first().innerText();
  assert.equal(tab.match(/\d+/)?.[0], badge);
});

for (const language of ["en", "es", "fr", "pt", "it", "el", "ru"]) {
  check(`tools search text fits on a phone (${language})`, { route: "/tools", size: "390x844", language }, async (page) => {
    const [text, room] = await page.locator("[data-tools-search]").evaluate((el) => {
      const style = getComputedStyle(el);
      const context = document.createElement("canvas").getContext("2d");
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.letterSpacing = style.letterSpacing;
      return [context.measureText(el.placeholder).width, el.clientWidth];
    });
    assert.ok(text <= room, `${Math.round(text)} px of text in ${room} px`);
  });
}

check("clipboard detection shows a sentence", { settings: { download: { clipboard_detection: true } } }, async (page) => {
  await page.evaluate((url) => (window.__answers["plugin:clipboard-manager|read_text"] = () => url), VIDEO);
  await page.locator(".toast .message").first().waitFor({ timeout: 8000 });
  for (const text of await page.locator(".toast .message").allInnerTexts()) assert.ok(!/^\w+\.\w+/.test(text), text);
});

check("refused links stay in the field with a count", {}, async (page) => {
  await page.evaluate(() => (window.__answers.download_from_url = (a) => { if (!a.url.endsWith("3")) throw "HTTP Error 403: Forbidden"; return { id: 1, title: "" }; }));
  await paste(page, `${VIDEO}1\n${VIDEO}2\n${VIDEO}3`);
  await downloadButton(page).click();
  await page.locator(".batch [role=alert]").waitFor({ timeout: 3000 });
  assert.match(await page.locator(".batch [role=alert]").innerText(), /2.*3/s);
  assert.equal(await page.locator(".batch-links li").count(), 2);
});

for (const theme of ["catppuccin-latte", "catppuccin-frappe", "eink-sepia"]) {
  for (const route of ["/", "/downloads", "/downloads?view=history", "/tools"]) {
    check(`contrast in ${theme} on ${route}`, { route, theme, state: "populated", reducedMotion: "reduce" }, async (page) => {
      await page.waitForTimeout(500);
      await page.evaluate(axeSource());
      const bad = await page.evaluate(async () => {
        const { violations } = await window.axe.run(document, { runOnly: ["color-contrast"] });
        return violations.flatMap((v) => v.nodes.map((n) => `${n.target} ${n.any[0]?.data?.contrastRatio}`));
      });
      assert.deepEqual(bad, []);
    });
  }
}

const wanted = process.argv[2]?.toLowerCase() ?? "";
const plan = checks.filter((c) => c.name.toLowerCase().includes(wanted));
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
let failed = 0;
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    for (let next = plan.shift(); next; next = plan.shift()) {
      const { size = "1100x720", route = "/", theme = "dark", reducedMotion, ...mock } = next.options;
      const [width, height] = size.split("x").map(Number);
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
      try {
        await context.addInitScript(buildTauriMockInitScript(theme, mock));
        await context.addInitScript(RECORDER);
        // The announcement of the day comes from the network and would open over the page.
        await context.route(/^https:/, (route) => route.abort());
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        await page.goto(`${BASE}${route}`, { timeout: 45000 });
        await page.locator("#main-content").waitFor({ timeout: 45000 });
        await page.waitForTimeout(600);
        await next.run(page);
        console.log(`ok    ${next.name}`);
      } catch (e) {
        failed++;
        console.log(`FAIL  ${next.name}\n      ${String(e.message).split("\n").slice(0, 6).join("\n      ")}`);
      } finally {
        await context.close();
      }
    }
  }),
);
await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
