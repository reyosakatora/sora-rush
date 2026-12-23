import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.connectOverCDP(
  process.env.CDP || "http://127.0.0.1:43507",
);
for (const width of [844, 1280]) {
  const context = await browser.newContext({
    viewport: { width, height: width === 844 ? 390 : 720 },
    hasTouch: width === 844,
  });
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("console", (msg) => {
    if (msg.type() === "error") {
      console.log(msg.text());
      errors.push(msg.text());
    }
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.cb = f);
  });
  await p.goto("http://localhost:5321");
  await p.waitForFunction(() => !document.querySelector("#go").disabled, null, {
    polling: 100,
  });
  await p.evaluate(async () => {
    window.r = await import(
      performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/race.ts")).name
    );
    window.ms = 0;
    window.tick = (n = 1) => {
      for (let i = 1; i < n; i++) r.step();
      cb((ms += 16.67));
    };
    tick();
  });
  const shot = async (n) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: "shots/" + width + "-" + n + ".png" });
  };
  const click = (id) =>
    p.evaluate((id) => document.getElementById(id).click(), id);
  const tick = (n) => p.evaluate((n) => tick(n), n);
  const until = (d) =>
    p.evaluate((d) => {
      let i = 0;
      while (r.player.d < d && i++ < 10000) {
        if (r.player.d > 210 && i % 10 === 0) {
          r.keys.clear();
          if (r.player.x + r.player.dx * 0.1 < -0.7) r.keys.add("KeyD");
          if (r.player.x + r.player.dx * 0.1 > 0.7) r.keys.add("KeyA");
          if (r.player.item) r.use();
        }
        r.step();
      }
      r.keys.clear();
      tick();
      return [r.state, r.player.d, r.player.item, r.player.cp];
    }, d);
  await shot("menu");
  if (width === 844) {
    const cdp = await context.newCDPSession(p);
    const before = await p.locator("#pilotName").textContent();
    for (const [type, x] of [
      ["touchStart", 643],
      ["touchMove", 565],
      ["touchEnd", 0],
    ]) {
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y: 174, id: 1 }] : [],
      });
      await p.waitForTimeout(70);
    }
    assert.notEqual(await p.locator("#pilotName").textContent(), before);
    await click("backPilot");
    assert.equal(await p.locator("#pilotName").textContent(), before);
  }
  await click("sound");
  assert(await p.evaluate(() => !r.sound));
  await click("sound");
  assert(await p.evaluate(() => r.sound));
  const previousPilot = await p.locator("#pilotName").textContent();
  await click("nextPilot");
  const currentPilot = await p.locator("#pilotName").textContent();
  assert.ok(currentPilot);
  assert.notEqual(currentPilot, previousPilot);
  await click("go");
  await tick(1);
  assert.equal(
    await p
      .locator("#leaders .me")
      .evaluate((row) => row.lastChild.textContent.trim()),
    currentPilot,
  );
  await shot("start");
  await tick(198);
  await shot("grid");
  const session = await context.newCDPSession(p);
  const touches = new Map();
  const input = async (k, on) => {
    if (width !== 844) return p.keyboard[on ? "down" : "up"](k);
    const {
      x,
      y,
      width: w,
      height: h,
    } = await p.locator("[data-key=" + k + "]").boundingBox();
    if (on)
      touches.set(k, { x: x + w / 2, y: y + h / 2, id: touches.size + 1 });
    else touches.delete(k);
    await session.send("Input.dispatchTouchEvent", {
      type: on ? "touchStart" : "touchEnd",
      touchPoints: [...touches.values()],
    });
    await p.waitForTimeout(50);
  };
  await input("KeyA", true);
  await input("Space", true);
  await tick(32);
  await shot("drift");
  await input("Space", false);
  await input("KeyA", false);
  await tick(2);
  assert(await p.evaluate(() => r.player.turbo > 0));
  await tick(50);
  await shot("turbo");
  await input("KeyS", true);
  await tick(25);
  assert(await p.evaluate(() => r.player.v < 200));
  await input("KeyS", false);
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
  });
  assert(await p.evaluate(() => r.state == "paused" && !r.keys.size));
  await click("resume");
  console.log(width, await until(185));
  assert(await p.evaluate(() => !!r.player.item));
  await input("KeyA", true);
  await input("Space", true);
  await input("KeyF", true);
  assert(
    await p.evaluate(
      () =>
        r.keys.has("KeyA") &&
        r.keys.has("Space") &&
        r.keys.has("KeyF") &&
        !r.player.item,
    ),
  );
  await input("KeyF", false);
  await input("Space", false);
  await input("KeyA", false);
  assert(await p.evaluate(() => r.keys.size === 0));
  if (width === 844) {
    // Keep the first pointer captured on KeyA while moving over KeyD.
    // The second finger must keep charging drift through the direction change.
    await input("KeyA", true);
    await input("Space", true);
    const target = await p.locator('[data-key="KeyD"]').boundingBox();
    Object.assign(touches.get("KeyA"), {
      x: target.x + target.width / 2,
      y: target.y + target.height / 2,
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [...touches.values()],
    });
    await p.waitForFunction(
      () => r.keys.has("KeyD") && !r.keys.has("KeyA") && r.keys.has("Space"),
      null,
      { polling: 50, timeout: 3000 },
    );
    // Give the rider a fresh shield and test the two-thumb path from drift to item.
    await p.evaluate(() => {
      r.player.item = "PERISAI";
      r.player.shield = 0;
      tick();
    });
    const gift = await p.locator("#item").boundingBox();
    Object.assign(touches.get("Space"), {
      x: gift.x + gift.width / 2,
      y: gift.y + gift.height / 2,
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [...touches.values()],
    });
    await p.waitForFunction(
      () =>
        r.keys.has("KeyD") &&
        r.keys.has("Space") &&
        !r.keys.has("KeyF") &&
        !r.player.item &&
        r.player.shield > 5.9,
      null,
      { polling: 50, timeout: 3000 },
    );
    await input("Space", false);
    await input("KeyA", false);
    assert(await p.evaluate(() => r.keys.size === 0));
  }
  await input("KeyD", true);
  await tick(29);
  await input("KeyD", false);
  for (const [d, name] of [
    [258, "barrier"],
    [342, "ramp"],
    [445, "jump"],
    [586, "taiko"],
    [595, "koi"],
    [650, "water"],
    [1175, "fan"],
    [1280, "tunnel"],
    [1303, "drums"],
  ]) {
    await until(d);
    await shot(name);
  }
  console.log(await until(4800));
  assert(await p.evaluate(() => r.state == "finish" && r.player.cp === 12));
  await shot("finish");
  assert(await p.evaluate(() => !document.querySelector("#panel").hidden));
  await click("retry");
  assert(await p.evaluate(() => r.timer == -3 && !r.player.d));
  assert(await p.evaluate(() => document.querySelector("#panel").hidden));
  await click("pause");
  await shot("pause");
  await click("home");
  await click("next");
  await p.waitForFunction(() => !document.querySelector("#go").disabled, null, {
    polling: 100,
  });
  await tick(1);
  await shot("dusk");
  await click("go");
  await tick(190);
  await shot("evening");
  for (const [d, n] of [
    [152, "gift"],
    [744, "air"],
    [1010, "lake"],
    [1895, "pass"],
    [2350, "hill"],
  ]) {
    await until(d);
    await shot(n);
  }
  console.log("Senja", await until(7200));
  assert(
    await p.evaluate(
      () =>
        r.state == "finish" &&
        r.lapTimes.length === 3 &&
        !document.querySelector("#panel").hidden,
    ),
  );
  await click("home");
  const expected =
    width === 844
      ? { HEMAT: [844, 390], HD: [1558, 720], ULTRA: [2337, 1080] }
      : { HEMAT: [960, 540], HD: [1920, 1080], ULTRA: [2560, 1440] };
  const quality = async (mode) => {
    await click("quality");
    const option = p.locator('#display[open] [data-mode="' + mode + '"]');
    assert.equal(
      await option.locator("span").textContent(),
      expected[mode].join(" × "),
    );
    if (mode === "HEMAT") await shot("quality");
    // The test owns requestAnimationFrame, so use the dialog's native close
    // event instead of Playwright's animation-frame-based actionability wait.
    await option.evaluate(
      (button) =>
        new Promise((resolve) => {
          button
            .closest("dialog")
            .addEventListener("close", () => resolve(), { once: true });
          button.click();
        }),
    );
    assert.equal(await p.locator("#quality").textContent(), mode);
    const pixels = await p
      .locator("#world")
      .evaluate((c) => [c.width, c.height]);
    assert.deepEqual(pixels, expected[mode]);
    console.log(width, mode, pixels);
  };
  await quality("HEMAT");
  await click("prev");
  await p.waitForFunction(() => !document.querySelector("#go").disabled, null, {
    polling: 100,
  });
  await quality("ULTRA");
  await quality("HD");
  await click("go");
  await tick(182);
  assert.deepEqual(
    await p.locator("#world").evaluate((c) => [c.width, c.height]),
    expected.HD,
  );
  if (width === 844) {
    await click("quality");
    assert(await p.evaluate(() => r.state === "paused"));
    for (const pad of ["compact", "normal", "large"]) {
      await p
        .locator('[data-pad="' + pad + '"]')
        .last()
        .evaluate((b) => b.click());
      assert.equal(await p.evaluate(() => localStorage.soraPad), pad);
    }
    await click("closeDisplay");
    await p.waitForFunction(() => r.state === "race", null, {
      polling: 50,
      timeout: 3000,
    });
    await tick(1);
    await shot("large");
    await until(91);
    await shot("daruma");
  }
  assert.deepEqual(errors, []);
  await context.close();
}
await browser.close();
