// Screenshot semua kendaraan model beda di menu + dino di garasi & balapan.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
const dist = new URL("./dist", import.meta.url).pathname;
const shots = new URL("../shots/", import.meta.url).pathname;
mkdirSync(shots + "veh", { recursive: true });
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2",".txt":"text/plain"};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
const nameOf = {0:"bangau",8:"naga",9:"roket",10:"balon",11:"pesawat",12:"kura",13:"mobil",14:"dino",15:"ayam",16:"unicorn",17:"koi"};
const names = null;
const vehs = process.argv[2] ? process.argv[2].split(",").map(Number) : [0,8,9,10,11,12,13,14,15,16,17];
const errors = [];
for (let i = 0; i < vehs.length; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(nameOf[vehs[i]] + ": " + e.message));
  await page.addInitScript((v) => { try { localStorage.soraQuality = "HEMAT"; localStorage.soraSkinVeh = String(v); localStorage.soraSkinChar = "0"; } catch {} }, vehs[i]);
  await page.route("http://sora.test/**", (route) => {
    let p = new URL(route.request().url()).pathname;
    if (p.endsWith("/")) p += "index.html";
    const file = join(dist, p);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
    route.fulfill({ status: 200, contentType: types[extname(file)] || "application/octet-stream", body: readFileSync(file) });
  });
  await page.goto("http://sora.test/");
  await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: shots + "veh/menu-" + nameOf[vehs[i]] + ".png" });
  if (nameOf[vehs[i]] === "dino") {
    // garasi terbuka
    await page.click("#garasiBtn");
    await page.waitForTimeout(700);
    await page.screenshot({ path: shots + "dino-garasi.png" });
    await page.click("#garasiBtn");
    await page.waitForTimeout(400);
    // balapan solo
    await page.click("#go");
    await page.waitForFunction(() => {
      const c = document.getElementById("clock")?.textContent;
      return c && c !== "0:00.00";
    }, null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: shots + "dino-balapan.png" });
    console.log("dino race clock", await page.evaluate(() => document.getElementById("clock").textContent));
  }
  await ctx.close();
  console.log("shot", nameOf[vehs[i]]);
}
await browser.close();
console.log("pageerrors:", errors.length, errors.join("; "));
if (errors.length) process.exit(1);
console.log("DINO TEST PASS");
