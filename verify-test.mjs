// Verifikasi: menu tanpa garasi, garasi dino/samurai, emot scroll, join sync.
import { chromium } from "playwright-core";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
const dist = new URL("./dist", import.meta.url).pathname;
const shots = new URL("../shots/", import.meta.url).pathname;
const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2",".txt":"text/plain"};
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
async function player(name, veh, char) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(([v, c]) => {
    try {
      localStorage.soraQuality = "HEMAT";
      localStorage.soraSkinVeh = String(v);
      localStorage.soraSkinChar = String(c);
    } catch {}
  }, [veh, char]);
  page.on("pageerror", (e) => console.log(name, "PAGEERROR", e.message));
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
  await page.waitForTimeout(1200);
  return page;
}
const p1 = await player("REY", 14, 13); // dino + samurai
await p1.screenshot({ path: shots + "menu-tanpa-garasi.png" });
console.log("menu screenshot ok, garasi hidden:", await p1.evaluate(() => document.getElementById("garasi").hidden));
// buka garasi, cek emot scroll + swatch kendaraan scroll
await p1.click("#garasiBtn");
await p1.waitForSelector("#garasi:not([hidden])");
await p1.waitForTimeout(500);
const scrollInfo = await p1.evaluate(() => {
  const out = {};
  for (const id of ["emMenu", "swVeh", "swChar"]) {
    const el = document.getElementById(id);
    el.scrollLeft = 0;
    const before = el.scrollLeft;
    el.scrollLeft = 9999;
    out[id] = { scrollW: el.scrollWidth, clientW: el.clientWidth, before, after: el.scrollLeft,
      overflowX: getComputedStyle(el).overflowX, touch: getComputedStyle(el).touchAction,
      buttons: el.querySelectorAll("button").length };
    el.scrollLeft = 0;
  }
  return out;
});
console.log("scroll garasi:", JSON.stringify(scrollInfo));
await p1.screenshot({ path: shots + "garasi-dino-samurai.png" });
await p1.click("#garasiBtn");
// host buat room, guest gabung via link ?room= (auto-join) di context baru
await p1.click("#mpToggle").catch(() => {});
await p1.fill("#mpName", "REY");
await p1.click("#mpCreate");
await p1.waitForFunction(() => document.getElementById("mpRoomCode").textContent.length === 5);
const code = await p1.textContent("#mpRoomCode");
console.log("room", code);
const p2 = await player("TEMAN", 15, 8); // ayam + robot
await p2.goto("http://sora.test/?room=" + code);
await p2.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 30000 });
await p2.waitForFunction(() => document.getElementById("mpPlayers").textContent.includes("REY"), null, { timeout: 15000 });
await p1.waitForFunction(() => document.getElementById("mpPlayers").textContent.includes("PEMAIN") || document.getElementById("mpPlayers").querySelectorAll("li").length === 2, null, { timeout: 15000 });
console.log("host lihat guest:", await p1.evaluate(() => document.getElementById("mpPlayers").textContent));
console.log("guest lihat host:", await p2.evaluate(() => document.getElementById("mpPlayers").textContent));
const mpScroll = await p1.evaluate(() => {
  const el = document.getElementById("mpEmotes");
  el.scrollLeft = 9999;
  return { scrollW: el.scrollWidth, clientW: el.clientWidth, after: el.scrollLeft, buttons: el.querySelectorAll("button").length };
});
console.log("scroll mpEmotes:", JSON.stringify(mpScroll));
await p1.screenshot({ path: shots + "lobby-host-baru.png" });
await p2.screenshot({ path: shots + "lobby-guest-ayam.png" });
const ok = scrollInfo.emMenu.after > 0 && scrollInfo.swVeh.after > 0 && mpScroll.after > 0;
console.log(ok ? "VERIFY PASS" : "VERIFY FAIL");
await browser.close();
process.exit(ok ? 0 : 1);
