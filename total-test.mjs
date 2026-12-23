// Cek total phone+PC + video bukti scroll geser semua baris emot/skin.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, renameSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
const dist = new URL("./dist", import.meta.url).pathname;
const shots = new URL("../shots/", import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2",".txt":"text/plain"};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
const results = [];
const check = (name, ok, extra = "") => { results.push([name, !!ok, extra]); console.log(ok ? "OK " : "FAIL ", name, extra); };
async function makePage(viewport, touch, record) {
  const ctx = await browser.newContext({
    viewport, hasTouch: touch, isMobile: touch,
    ...(record ? { recordVideo: { dir: shots + "video-tmp", size: viewport } } : {}),
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => { try { localStorage.soraQuality = "HEMAT"; localStorage.soraSkinVeh = "14"; localStorage.soraSkinChar = "13"; } catch {} });
  await page.route("http://sora.test/**", (route) => {
    let p = new URL(route.request().url()).pathname;
    if (p.endsWith("/")) p += "index.html";
    const file = join(dist, p);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "404" });
    route.fulfill({ status: 200, contentType: types[extname(file)] || "application/octet-stream", body: readFileSync(file) });
  });
  await page.routeWebSocket(/sora\.test.*\/ws/, (ws) => {
    const server = new WebSocket("ws://127.0.0.1:8097/ws");
    const queue = [];
    server.onopen = () => queue.forEach((m) => server.send(m));
    ws.onMessage((m) => server.readyState === 1 ? server.send(m) : queue.push(m));
    server.onmessage = (e) => ws.send(e.data);
    ws.onClose(() => server.close());
    server.onclose = () => ws.close();
  });
  await page.goto("http://sora.test/");
  await page.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
  await page.waitForTimeout(1000);
  return { ctx, page, errors };
}
async function swipe(page, selector) {
  const box = await page.locator(selector).boundingBox();
  if (!box) return -1;
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width - 24, x1 = box.x + 24;
  const cdp = await page.context().newCDPSession(page);
  const pt = (x) => [{ x, y, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x0) });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(x0 + (x1 - x0) * i / 10) });
    await page.waitForTimeout(40);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(350);
  return page.evaluate((sel) => document.querySelector(sel).scrollLeft, selector);
}
// ---------- PHONE (landscape) + video ----------
const ph = await makePage({ width: 844, height: 390 }, true, true);
const p = ph.page;
await p.screenshot({ path: shots + "total-phone-menu.png" });
check("phone menu tampil", await p.evaluate(() => !document.getElementById("menu").hidden));
check("phone ikon SVG garasi", await p.evaluate(() => !!document.querySelector("#garasiBtn svg")));
check("phone ikon SVG mabar", await p.evaluate(() => !!document.querySelector("#mpToggle svg")));
await p.tap("#garasiBtn");
await p.waitForSelector("#garasi:not([hidden])");
await p.waitForTimeout(500);
for (const id of ["#swChar", "#swVeh", "#emMenu"]) {
  const before = await p.evaluate((s) => document.querySelector(s).scrollLeft, id);
  const after = await swipe(p, id);
  check("phone geser " + id, after > before + 40, before + "->" + Math.round(after));
  await p.waitForTimeout(300);
}
await p.screenshot({ path: shots + "total-phone-garasi-scroll.png" });
// pilih ayam + robot dari baris yang sudah digeser
await p.evaluate(() => { document.getElementById("swVeh").scrollLeft = 9999; document.getElementById("swChar").scrollLeft = 9999; });
await p.waitForTimeout(400);
await p.tap("#swVeh button:nth-child(16)"); // AYAM
await p.tap("#swChar button:nth-child(9)"); // ROBOT
await p.waitForTimeout(600);
check("phone pilih ayam/robot", await p.evaluate(() =>
  document.getElementById("nmVeh").textContent.includes("AYAM") &&
  document.getElementById("nmChar").textContent.includes("ROBOT")),
  await p.evaluate(() => document.getElementById("nmVeh").textContent + "/" + document.getElementById("nmChar").textContent));
await p.tap("#garasiBtn");
// mabar: buat room, geser emot lobby
await p.evaluate(() => { const t = document.getElementById("mpToggle"); if (document.getElementById("mabar").classList.contains("closed")) t.click(); });
await p.fill("#mpName", "REY");
await p.tap("#mpCreate");
await p.waitForFunction(() => document.getElementById("mpRoomCode").textContent.length === 5, null, { timeout: 15000 });
check("phone buat room", true, await p.textContent("#mpRoomCode"));
const mpAfter = await swipe(p, "#mpEmotes");
check("phone geser #mpEmotes", mpAfter > 40, "->" + Math.round(mpAfter));
await p.screenshot({ path: shots + "total-phone-lobby.png" });
// mulai balapan solo di room, geser emoteBar
await p.tap("#mpStart");
await p.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
check("phone balapan jalan", true, await p.evaluate(() => document.getElementById("clock").textContent));
check("phone emoteBar tampil", await p.evaluate(() => !document.getElementById("emoteBar").hidden));
const barAfter = await swipe(p, "#emoteBar");
check("phone geser #emoteBar", barAfter > 40, "->" + Math.round(barAfter));
await p.screenshot({ path: shots + "total-phone-race.png" });
check("phone tanpa pageerror", ph.errors.length === 0, ph.errors.join(";"));
const video = p.video();
await ph.ctx.close();
if (video) {
  const vp = await video.path();
  renameSync(vp, shots + "video-scroll-phone.webm");
  console.log("video:", shots + "video-scroll-phone.webm");
}
// ---------- PC ----------
const pc = await makePage({ width: 1280, height: 720 }, false, false);
const q = pc.page;
await q.screenshot({ path: shots + "total-pc-menu.png" });
check("pc menu tampil", await q.evaluate(() => !document.getElementById("menu").hidden));
await q.click("#next"); await q.waitForTimeout(2600);
check("pc ganti sirkuit", await q.evaluate(() => document.getElementById("cName").textContent.length > 3),
  await q.evaluate(() => document.getElementById("cName").textContent));
await q.click("#garasiBtn");
await q.waitForSelector("#garasi:not([hidden])");
const wheel = await q.evaluate(() => {
  const el = document.getElementById("emMenu");
  el.scrollLeft = 0;
  el.dispatchEvent(new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true }));
  return el.scrollLeft;
});
check("pc roda mouse geser emot", wheel > 40, "->" + Math.round(wheel));
await q.click("#garasiBtn");
await q.click("#go");
await q.waitForFunction(() => {
  const c = document.getElementById("clock")?.textContent;
  return c && c !== "0:00.00";
}, null, { timeout: 90000 });
check("pc balapan jalan", true, await q.evaluate(() => document.getElementById("clock").textContent));
await q.keyboard.down("KeyD"); await q.waitForTimeout(1500); await q.keyboard.up("KeyD");
await q.screenshot({ path: shots + "total-pc-race.png" });
check("pc tanpa pageerror", pc.errors.length === 0, pc.errors.join(";"));
await pc.ctx.close();
await browser.close();
const fails = results.filter((r) => !r[1]);
console.log(fails.length ? "TOTAL FAIL " + JSON.stringify(fails) : "TOTAL PASS " + results.length + " cek");
process.exit(fails.length ? 1 : 0);
