import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.connectOverCDP(
  process.env.CDP ?? "http://127.0.0.1:43507",
);
const ctx = await browser.newContext({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: 3,
});
const p = await ctx.newPage(),
  errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const baseUrl = process.env.URL_GAME || "https://www.osakatora.cv/sora-rush/";
await p.goto(baseUrl);
await p.locator("#go:enabled").waitFor();
const shot = async (n) => p.screenshot({ path: "/tmp/ultra-" + n + ".png" });
const tap = (s) => p.locator(s).tap();
console.log(
  "phone",
  await p.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]),
);
await tap("#quality");
await tap('button[data-pad="large"]');
await shot("options");
await tap('[data-mode="ULTRA"]');
await p.waitForTimeout(300);
await shot("rey");
const names = new Set();
for (let i = 0; i < 6; i++) {
  const name = await p.locator("#pilotName").textContent();
  names.add(name);
  if (i === 2 || i === 5) await shot(name);
  await tap("#nextPilot");
}
assert.equal(names.size, 6);
console.log("pilots", Array.from(names));
const resolution = await p.evaluate(() => {
  const gl = document.querySelector("#world").getContext("webgl2");
  return [gl.drawingBufferWidth, gl.drawingBufferHeight];
});
console.log("buffer", resolution);
assert.deepEqual(resolution, [2532, 1170]);
await tap("#go");
await p.waitForTimeout(1150);
await shot("grid");
await p.waitForTimeout(3500);
await shot("run");
await p.setViewportSize({ width: 390, height: 844 });
await p.locator("#rotate").waitFor();
await p.setViewportSize({ width: 844, height: 390 });
await p.locator("#panel").waitFor();
await tap("#home");
await tap("#nextPilot");
let choice = await p.locator("#pilotName").textContent();
await p.reload();
await p.locator("#go:enabled").waitFor();
assert.equal(await p.locator("#pilotName").textContent(), choice);
assert.equal(await p.locator("#quality").textContent(), "ULTRA");
assert.equal(await p.locator("body").getAttribute("data-pad"), "large");
console.log("rotation and persistence OK", errors);
assert.deepEqual(errors, []);
await ctx.close();
await browser.close();
