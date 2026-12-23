import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.connectOverCDP(
  process.env.CDP || "http://127.0.0.1:43507",
);
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
});
const p = await context.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await p.addInitScript(() => {
  const orig = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (node, ...r) {
    if (node instanceof AudioDestinationNode) {
      window.wave = this.context.createAnalyser();
      orig.call(this, wave);
    }
    return orig.call(this, node, ...r);
  };
});
await p.goto(process.env.URL_GAME || "https://www.osakatora.cv/sora-rush/");
await p.locator("#go:enabled").waitFor();
const check = () =>
  p.evaluate(() => {
    let data = new Float32Array(wave.fftSize);
    wave.getFloatTimeDomainData(data);
    return {
      peak: Math.max(...data.map(Math.abs)),
      audio: wave.context.state,
      quality: document.querySelector("#quality").innerText,
      time: document.querySelector("#clock").innerText,
    };
  });
const fps = () =>
  p.evaluate(async () => {
    let frames = [];
    await new Promise((resolve) => {
      function capture(t) {
        frames.push(t);
        if (t - frames[0] > 4200) resolve();
        else requestAnimationFrame(capture);
      }
      requestAnimationFrame(capture);
    });
    return ((frames.length - 1) * 1000) / (frames.at(-1) - frames[0]);
  });
await p.locator("#next").click();
await p.locator("#go:enabled").waitFor();
assert.equal(await p.locator("#cName").innerText(), "SENJA HEIGHTS");
await p.locator("#go").click();
await p.waitForTimeout(4300);
assert.deepEqual(
  await p.locator("#world").evaluate((c) => [c.width, c.height]),
  [1920, 1080],
);
console.log("HD", await fps(), await check());
assert((await check()).peak > 0);
await p.locator("#sound").click();
await p.waitForTimeout(400);
assert.equal((await check()).audio, "suspended");
await p.locator("#sound").click();
await p.locator("#quality").click();
const pausedAt = (await check()).time;
await p.locator('#display[open] [data-mode="HEMAT"]').click();
await p.waitForFunction(
  (frozen) =>
    !document.querySelector("#display").open &&
    document.querySelector("#quality").textContent === "HEMAT" &&
    document.querySelector("#panel").hidden &&
    document.querySelector("#clock").textContent !== frozen,
  pausedAt,
);
assert.deepEqual(
  await p.locator("#world").evaluate((c) => [c.width, c.height]),
  [960, 540],
);
console.log("HEMAT", await fps(), await check());
assert((await check()).peak > 0);
await p.keyboard.press("p");
await p.locator("#home").click();
await p.locator("#prev").click();
await p.locator("#go:enabled").waitFor();
assert.equal(await p.locator("#cName").innerText(), "SAKURA SKYWAY");
await p.locator("#go").click();
await p.waitForTimeout(4400);
console.log("Sakura", await check(), errors);
assert.deepEqual(errors, []);
await context.close();
await browser.close();
