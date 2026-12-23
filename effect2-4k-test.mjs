// Bukti 4K + AUTO: viewport 3840x2160, Social Island + balapan, render stats.
import { chromium } from "playwright-core";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
const DIST = new URL("./dist", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain" };
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/hatch/bin/hatch-chromium-sandbox",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.removeItem("soraQuality"); } catch {} });
await page.route("http://sora.test/**", async (route) => {
  const u = new URL(route.request().url());
  if (u.pathname.endsWith("/api/leaderboard"))
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, entries: [] }) });
  let p = u.pathname;
  if (p.endsWith("/")) p += "index.html";
  const file = join(DIST, p);
  if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
  return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || "application/octet-stream", body: readFileSync(file) });
});
await page.goto("http://sora.test/");
await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 60000 });
await page.waitForTimeout(1500);
console.log("menu stats", JSON.stringify(await page.evaluate(() => window.__soraPerf())));
await page.click('#modeRow button[data-smode="social"]');
await page.click("#go");
await page.waitForSelector("#socialHud:not([hidden])", { timeout: 30000 });
await page.waitForTimeout(2500);
console.log("social stats", JSON.stringify(await page.evaluate(() => window.__soraPerf())));
await page.screenshot({ timeout: 120000, path: "/home/hatch/workspace/your_files/effect2-4k-social.png" });
await page.evaluate(() => document.getElementById("socExitBtn").click());
await page.waitForSelector("#menu:not([hidden])", { timeout: 15000 });
await page.click('#modeRow button[data-smode="race"]');
await page.click("#go");
await page.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 120000 });
await page.waitForTimeout(2000);
console.log("race stats", JSON.stringify(await page.evaluate(() => window.__soraPerf())));
await page.screenshot({ timeout: 120000, path: "/home/hatch/workspace/your_files/effect2-4k-race.png" });
console.log("errors", JSON.stringify(errors));
await browser.close();
