import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.connectOverCDP(
  process.env.CDP || "http://127.0.0.1:43507",
);
const ctx = await browser.newContext({
  hasTouch: true,
  viewport: { width: 844, height: 390 },
});
const p = await ctx.newPage();
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
await p.addInitScript(() => {
  window.requestAnimationFrame = (f) => (window.cb = f);
});
await p.goto(process.env.URL_GAME || "http://localhost:5321");
await p.waitForFunction(() => !document.querySelector("#go").disabled, null, {
  polling: 100,
});
await p.evaluate(() => {
  window.time = 0;
  window.tick = () => cb((time += 20));
  tick();
});
const take = async (n) => {
  await p.evaluate(() => tick());
  await p.waitForTimeout(300);
  await p.screenshot({ path: "/tmp/" + n + ".png" });
};
const click = (id) =>
  p.evaluate((id) => document.querySelector(id).click(), id);
for (const [width, height] of [
  [844, 390],
  [640, 360],
  [740, 330],
  [568, 320],
  [667, 375],
  [915, 412],
  [1024, 768],
]) {
  await p.setViewportSize({ width, height });
  await take("menu" + width);
  await click("#go");
  await take("race" + width);
  await click("#quality");
  await take("quality" + width);
  for (const size of ["normal", "compact", "large"]) {
    await click('[data-pad="' + size + '"]');
    const result = await p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const map = box("#map"),
        item = box("#item"),
        steer = box("#steer"),
        pedals = box("#pedals"),
        speed = box("#speed"),
        leaders = box("#leaders div:last-child");
      return {
        clearMap: map.bottom <= item.top,
        clearSpeed: speed.bottom < steer.top,
        clearHUD: leaders.bottom < speed.top,
        gap: pedals.left - steer.right,
        onscreen:
          pedals.bottom <= innerHeight &&
          steer.bottom <= innerHeight &&
          pedals.right <= innerWidth &&
          steer.left >= 0,
        dialog:
          box("#display").bottom <= innerHeight &&
          document.querySelector("#display").scrollHeight <=
            document.querySelector("#display").clientHeight,
      };
    });
    for (const [key, value] of Object.entries(result))
      assert(
        key === "gap" ? value > 0 : value,
        JSON.stringify({ width, size, key, value }),
      );
  }
  console.log(width, "OK");
  await click("#closeDisplay");
  await p.waitForTimeout(100);
  await take("large" + width);
  await click("#pause");
  await take("pause" + width);
  await click("#home");
}
await ctx.close();
await browser.close();
