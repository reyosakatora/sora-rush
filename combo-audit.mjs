// Audit posisi: semua karakter di dino + semua kendaraan dengan samurai.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
const dist = new URL("./dist", import.meta.url).pathname;
const shots = new URL("../shots/combo/", import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2"};
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.soraQuality = "HD"; localStorage.soraSkinVeh = "14"; localStorage.soraSkinChar = "0"; } catch {} });
await page.route("http://sora.test/**", (route) => {
  let p = new URL(route.request().url()).pathname;
  if (p.endsWith("/")) p += "index.html";
  const file = join(dist, p);
  if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
  route.fulfill({ status: 200, contentType: types[extname(file)] || "application/octet-stream", body: readFileSync(file) });
});
await page.goto("http://sora.test/");
await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
await page.waitForTimeout(1200);
await page.click("#garasiBtn");
await page.waitForTimeout(400);
const clip = { x: 480, y: 40, width: 520, height: 560 };
for (let c = 0; c < 14; c++) {
  await page.evaluate((i) => document.querySelectorAll("#swChar button")[i].click(), c);
  await page.waitForTimeout(650);
  await page.screenshot({ path: shots + "char-" + c + ".png", clip });
}
await page.evaluate(() => document.querySelectorAll("#swChar button")[13].click());
for (let v = 0; v < 18; v++) {
  await page.evaluate((i) => document.querySelectorAll("#swVeh button")[i].click(), v);
  await page.waitForTimeout(650);
  await page.screenshot({ path: shots + "veh-" + v + ".png", clip });
}
await browser.close();
console.log("errors", errors.length, errors.join(";"));
console.log("COMBO AUDIT DONE");
