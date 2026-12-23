/**
 * Multi-touch phone controls for racing:
 * - Virtual analog steering joystick (#steerStick) with smooth drag & instant left/right tap.
 * - Optional large ergonomic button pair (KeyA / KeyD) when user chooses button mode.
 * - Independent right-thumb action buttons (REM / DRIFT / ITEM), including slide-up from DRIFT to ITEM.
 */
type Hold = { key: string; target: HTMLElement; swipeUsed?: boolean };
const steering = (key: string) => key === "KeyA" || key === "KeyD";
const pedal = (key: string) => key === "KeyS" || key === "Space";

export function bindControls(
  down: (key: string) => void,
  up: (key: string) => void,
  onAnalog?: (x: number, active: boolean) => void,
): () => void {
  const pad = document.getElementById("touch")!;
  const hud = document.getElementById("hud")!;
  const stick = document.getElementById("steerStick");
  const knob = document.getElementById("steerKnob");
  const buttons = new Map(
    Array.from(
      hud.querySelectorAll<HTMLButtonElement>("[data-key]"),
      (button) => [button.dataset.key!, button] as const,
    ),
  );
  const fingers = new Map<number, Hold>();
  let active = new Set<string>();
  let stickPointerId: number | null = null;

  function updateStickVisual(nx: number, ny: number, held: boolean) {
    if (!stick || !knob) return;
    const rect = stick.getBoundingClientRect();
    const maxR = Math.max(24, rect.width * 0.34);
    const px = nx * maxR;
    const py = ny * maxR * 0.38;
    knob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    stick.classList.toggle("held", held);
    stick.classList.toggle("dir-l", held && nx < -0.14);
    stick.classList.toggle("dir-r", held && nx > 0.14);
  }

  function applyStickFromEvent(event: PointerEvent) {
    if (!stick) return;
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const maxR = Math.max(24, r.width * 0.36);
    const rawX = (event.clientX - cx) / maxR;
    const rawY = (event.clientY - cy) / maxR;
    const len = Math.hypot(rawX, rawY);
    const clampedX = len > 1 ? rawX / len : rawX;
    const clampedY = len > 1 ? rawY / len : rawY;
    const dead = 0.08;
    const magX = Math.abs(clampedX);
    const outX =
      magX <= dead
        ? 0
        : Math.sign(clampedX) * Math.min(1, (magX - dead) / (1 - dead));
    updateStickVisual(clampedX, clampedY, true);
    onAnalog?.(outX, true);
  }

  function releaseStick() {
    if (stickPointerId === null) return;
    const id = stickPointerId;
    stickPointerId = null;
    if (stick?.hasPointerCapture(id)) {
      try {
        stick.releasePointerCapture(id);
      } catch {}
    }
    updateStickVisual(0, 0, false);
    onAnalog?.(0, false);
  }

  function sync() {
    // When two fingers overlap during a change of direction, the newer
    // direction wins. Lifting the newer finger restores the first one.
    const wanted = new Set<string>();
    let direction = "";
    for (const { key } of fingers.values()) {
      if (steering(key)) direction = key;
      else wanted.add(key);
    }
    if (direction) wanted.add(direction);
    for (const k of active) {
      if (wanted.has(k)) continue;
      up(k);
      buttons.get(k)?.classList.remove("held");
    }
    for (const k of wanted) {
      if (active.has(k)) continue;
      down(k);
      buttons.get(k)?.classList.add("held");
    }
    active = wanted;
  }

  function reset() {
    releaseStick();
    const captured = Array.from(fingers);
    fingers.clear();
    sync();
    for (const [id, { target }] of captured) {
      if (target.hasPointerCapture(id)) {
        try {
          target.releasePointerCapture(id);
        } catch {}
      }
    }
  }

  function midpoint(left: string, right: string) {
    return (
      (buttons.get(left)!.getBoundingClientRect().right +
        buttons.get(right)!.getBoundingClientRect().left) *
      0.5
    );
  }

  function press(event: PointerEvent) {
    if (event.button !== 0 || hud.hidden) return;
    if (stick && (event.target as Element).closest("#steerStick")) {
      event.preventDefault();
      stickPointerId = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      applyStickFromEvent(event);
      return;
    }
    let target = (event.target as Element).closest<HTMLElement>("[data-key]");
    let key = target?.dataset.key;
    // The full rocker is sensitive in button mode, including the space between arrows.
    if (
      !key &&
      document.body.dataset.ctrl === "buttons" &&
      (event.target as Element).closest("#steer")
    ) {
      key = event.clientX < midpoint("KeyA", "KeyD") ? "KeyA" : "KeyD";
      target = buttons.get(key)!;
    }
    if (!key || !target) return;
    event.preventDefault();
    target.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { key, target });
    sync();
  }

  function move(event: PointerEvent) {
    if (stickPointerId === event.pointerId) {
      if (event.pointerType === "mouse" && !(event.buttons & 1)) {
        releaseStick();
        return;
      }
      applyStickFromEvent(event);
      return;
    }
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      release(event);
      return;
    }
    const { key } = finger;
    let next = key;
    if (steering(key)) {
      const dx = event.clientX - midpoint("KeyA", "KeyD");
      if (Math.abs(dx) > 5) next = dx < 0 ? "KeyA" : "KeyD";
    } else if (pedal(key)) {
      if (key === "Space" && !finger.swipeUsed && !active.has("KeyF")) {
        const gift = buttons.get("KeyF")!;
        const r = gift.getBoundingClientRect();
        const distance = Math.hypot(
          event.clientX - r.left - r.width / 2,
          event.clientY - r.top - r.height / 2,
        );
        if (distance < r.width * 0.45) {
          finger.swipeUsed = true;
          down("KeyF");
          up("KeyF");
          gift.animate(
            [
              { scale: "1.14", filter: "brightness(1.7)" },
              { scale: "1", filter: "brightness(1)" },
            ],
            { duration: 225 },
          );
          return;
        }
      }
      const other = key === "Space" ? "KeyS" : "Space";
      const r = buttons.get(other)!.getBoundingClientRect();
      if (
        event.clientX > r.left + 5 &&
        event.clientX < r.right - 5 &&
        event.clientY > r.top + 5 &&
        event.clientY < r.bottom - 5
      )
        next = other;
    }
    if (next === key) return;
    fingers.delete(event.pointerId);
    fingers.set(event.pointerId, { ...finger, key: next });
    sync();
  }

  function release(event: PointerEvent) {
    if (stickPointerId === event.pointerId) {
      releaseStick();
      return;
    }
    if (fingers.delete(event.pointerId)) sync();
  }

  hud.addEventListener("pointerdown", press);
  hud.addEventListener("pointermove", move);
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const) {
    hud.addEventListener(name, release);
  }
  for (const el of [pad, buttons.get("KeyF")!]) {
    el.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  window.addEventListener("blur", reset);
  window.addEventListener("pagehide", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  return reset;
}
