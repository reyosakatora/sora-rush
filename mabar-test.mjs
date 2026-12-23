// Two-player mabar test: two browser contexts, one room, start together,
// remote name visible, positions move. Screenshots to ../shots/
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const BASE = process.env.BASE || "http://127.0.0.1:8097/";
mkdirSync(new URL("../shots", import.meta.url), { recursive: true });
const shot = (p, n) =>
  p.screenshot({ path: new URL("../shots/" + n, import.meta.url).pathname });

const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/meta-chromium/chrome",
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
async function player(name) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.soraQuality = "HEMAT"; } catch {} });
  page.on("pageerror", (e) => console.log(name, "PAGEERROR", e.message));
  if (BASE.includes("sora.test")) {
    // Sandbox browser cannot reach localhost: serve dist via route
    // interception and bridge the WebSocket to the real local server.
    const dist = new URL("./dist", import.meta.url).pathname;
    const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff":"font/woff",".woff2":"font/woff2",".txt":"text/plain"};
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
  }
  await page.goto(BASE);
  await page.click("#mpToggle"); // expand panel if collapsed
  await page.waitForFunction(
    () => !document.getElementById("go").disabled,
    null,
    { timeout: 30000 },
  );
  await page.fill("#mpName", name);
  return page;
}
const p1 = await player("REY");
const p2 = await player("TEMAN");
// Garasi skin + emot menu (p1: neon char + pink crane)
await p1.click("#garasiBtn");
await p1.waitForSelector("#garasi:not([hidden])");
await p1.click("#swChar button:nth-child(2)");
await p1.click("#swVeh button:nth-child(2)");
await p1.click("#emMenu button:nth-child(2)");
await p1.waitForTimeout(600);
await shot(p1, "menu-garasi-skin.png");
await p1.click("#garasiBtn");
// Host pilih map Neon Night (next x2)
await p1.click("#next"); await p1.waitForTimeout(2500);
await p1.click("#next");
await p1.waitForFunction(() => document.getElementById("cName").textContent.includes("NEON"), null, {timeout:30000});
await p1.waitForFunction(() => !document.getElementById("go").disabled, null, {timeout:30000});
console.log("course:", await p1.textContent("#cName"));
await shot(p1, "menu-neon.png");
// Guest lihat map Snow Peak dulu
for (let i=0;i<3;i++){ await p2.click("#next"); await p2.waitForTimeout(2200); }
await p2.waitForFunction(() => document.getElementById("cName").textContent.includes("SNOW"), null, {timeout:30000});
await p2.waitForFunction(() => !document.getElementById("go").disabled, null, {timeout:30000});
console.log("guest course:", await p2.textContent("#cName"));
await shot(p2, "menu-snow.png");
await p1.click("#mpCreate");
await p1.waitForFunction(
  () => document.getElementById("mpRoomCode").textContent.length === 5,
);
const code = await p1.textContent("#mpRoomCode");
console.log("room code:", code);
await p2.fill("#mpCode", code);
await p2.click("#mpJoinBtn");
await p2.waitForFunction(
  () => document.getElementById("mpPlayers").textContent.includes("REY"),
);
await p1.waitForFunction(
  () => document.getElementById("mpPlayers").textContent.includes("TEMAN"),
);
console.log("lobby ok, both see each other");
// Emote chat lobby: host kirim, guest terima toast
await p1.click("#mpEmotes button:nth-child(2)");
await p2.waitForFunction(() => document.body.textContent.includes("Gas!"), null, {timeout:10000});
console.log("emote lobby ok");
await shot(p1, "mabar-lobby-host.png");
await shot(p2, "mabar-lobby-guest.png");
await p2.click("#mpReady");
await p1.waitForFunction(
  () => !document.getElementById("mpStart").disabled,
);
await p1.click("#mpStart");
// countdown runs on game time; headless swiftshader is slow, wait for GO
await p1.waitForFunction(
  () => {
    const c = document.getElementById("clock")?.textContent;
    return c && c !== "0:00.00";
  },
  null,
  { timeout: 90000 },
);
console.log("GO, clock moving");
const probe = async (tag) => console.log(tag, await p1.evaluate(() => ({
  menu: document.getElementById("menu").hidden,
  hud: document.getElementById("hud").hidden,
  clock: document.getElementById("clock")?.textContent,
  count: document.getElementById("count")?.textContent,
  panel: document.getElementById("mabar").hidden,
})));
await probe("after GO");
// Emote bar saat balapan
await p1.click("#emoteBar button:nth-child(5)");
await p2.waitForFunction(() => document.body.textContent.includes("Juara!"), null, {timeout:10000});
console.log("emote race ok");
await p1.keyboard.down("KeyD");
await p2.keyboard.down("KeyA");
await p1.waitForTimeout(3000); await probe("steering"); await p1.waitForTimeout(3000); await probe("steered");
await p1.keyboard.up("KeyD");
await p2.keyboard.up("KeyA");
await p1.waitForTimeout(2500);
const hud1 = await p1.evaluate(() => ({
  leaders: document.getElementById("leaders").textContent,
  clock: document.getElementById("clock")?.textContent,
  km: document.getElementById("km")?.textContent,
  tag: [...document.querySelectorAll(".mp-tag")]
    .filter((t) => t.style.display === "block")
    .map((t) => t.textContent),
}));
const hud2 = await p2.evaluate(() => ({
  leaders: document.getElementById("leaders").textContent,
  clock: document.getElementById("clock")?.textContent,
}));
console.log("P1 hud:", JSON.stringify(hud1));
console.log("P2 hud:", JSON.stringify(hud2));
await shot(p1, "mabar-race-host.png");
await shot(p2, "mabar-race-guest.png");
const ok =
  hud1.leaders.includes("TEMAN") &&
  hud2.leaders.includes("REY") &&
  hud1.clock && hud1.clock !== "0:00.00" && Number(hud1.km) > 0;
console.log(ok ? "MABAR TEST PASS" : "MABAR TEST FAIL");
await browser.close();
process.exit(ok ? 0 : 1);
