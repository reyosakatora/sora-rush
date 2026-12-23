// Video bukti dino jalan: balapan phone landscape, rekam 6 detik.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { join, extname } from "node:path";
const dist = new URL("./dist", import.meta.url).pathname;
const shots = new URL("../shots/", import.meta.url).pathname;
mkdirSync(shots + "video-tmp", { recursive: true });
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2"};
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true,
  recordVideo: { dir: shots + "video-tmp", size: { width: 844, height: 390 } } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { try { localStorage.soraQuality = "HD"; localStorage.soraSkinVeh = "14"; localStorage.soraSkinChar = "13"; } catch {} });
await page.route("http://sora.test/**", (route) => {
  let p = new URL(route.request().url()).pathname;
  if (p.endsWith("/")) p += "index.html";
  const file = join(dist, p);
  if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
  route.fulfill({ status: 200, contentType: types[extname(file)] || "application/octet-stream", body: readFileSync(file) });
});
await page.goto("http://sora.test/");
await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
await page.waitForTimeout(1000);
await page.tap("#go");
await page.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: shots + "dino-jalan-" + i + ".png" });
}
console.log("clock", await page.evaluate(() => document.getElementById("clock").textContent));
const video = page.video();
await ctx.close();
if (video) renameSync(await video.path(), shots + "video-dino-jalan.webm");
await browser.close();
console.log("errors", errors.length, errors.join(";"));
if (errors.length) process.exit(1);
console.log("DINO VIDEO PASS");
