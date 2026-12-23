// Garasi skin + emot menu + rapihin layout menu utama.
import { charSkins, vehSkins } from "./characters";
import { mySkin, setMySkin } from "./world";
import * as R from "./race";

export const EMOTES = ["😀", "🔥", "👏", "😱", "🏆", "💨", "❤️", "🤣", "😎", "🥳", "😭", "😡", "👍", "👎", "🙏", "⚡"];
export const EMOTE_TEXT = [
  "Halo!",
  "Gas!",
  "Mantap!",
  "Awas!",
  "Juara!",
  "Ngebut!",
  "Suka!",
  "Wkwk!",
  "Santai!",
  "Pesta!",
  "Yahh!",
  "Awas ya!",
  "Setuju!",
  "Noo!",
  "Makasih!",
  "Petir!",
];

type Hooks = {
  onSkin: () => void;
  onEmote: (i: number) => void;
};
let hooks: Hooks;

const css = document.createElement("style");
css.textContent = `
/* --- Menu rapi: logo/kursus/mulai kiri, mabar kanan, garasi kanan atas --- */
main{width:min(42vw,66vh)!important;top:45%!important}
#mabar{left:auto!important;right:12px;bottom:118px!important;width:min(262px,86vw)!important;
 max-height:52dvh;overflow:auto}
#mabar .code{font-size:24px!important}
#mabar ul{margin:5px 0!important}
#mabar .hint{font-size:11px!important}
#mabar button{padding:7px 6px!important}
#mpHint{display:none}
#pilot{left:59%!important;top:86%!important}
.ic{vertical-align:-3px;margin-right:6px;flex:none}
#mabar,#garasi,#emoteBar{touch-action:pan-x pan-y}
#mabar *,#garasi *,#emoteBar *{touch-action:pan-x pan-y}
#garasi .sw,#garasi .emotes,#mpEmotes,#emoteBar{touch-action:pan-x!important}
#garasi .sw button,#garasi .emotes button,#mpEmotes button,#emoteBar button{touch-action:pan-x!important}
#garasiBtn{display:flex;align-items:center;position:fixed;right:12px;top:64px;z-index:45;border:2px solid #fff6da66;
 background:rgba(16,24,48,.9);color:#fff6da;border-radius:12px;padding:9px 14px;
 font:700 14px inherit;cursor:pointer;letter-spacing:.06em}
#garasiBtn:hover{background:#ff382b}
#garasi{position:fixed;right:12px;top:112px;z-index:46;width:min(272px,88vw);
 box-sizing:border-box;background:rgba(16,24,48,.94);border:2px solid #fff6da44;
 border-radius:14px;padding:12px;color:#fff6da;max-height:calc(100dvh - 130px);overflow:auto}
#garasi h3{margin:0 0 4px;font-size:15px;letter-spacing:.1em}
#garasi .lbl{font-size:11px;letter-spacing:.14em;color:#ffdd9b;margin:10px 0 5px}
#garasi .sw{display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;-webkit-overflow-scrolling:touch;scrollbar-width:thin;padding-bottom:5px}
#garasi .sw button{flex:0 0 auto;width:38px;height:38px;font-size:17px;border-radius:10px;border:3px solid #ffffff33;
 cursor:pointer;padding:0}
#garasi .sw button.on{border-color:#ffd23e;transform:scale(1.12)}
#garasi .nm{font-size:13px;font-weight:700;margin-top:4px}
#garasi .emotes,#mpEmotes,#emoteBar{display:flex;flex-wrap:nowrap;gap:6px;
 overflow-x:auto;overflow-y:hidden;touch-action:pan-x;-webkit-overflow-scrolling:touch;
 scrollbar-width:thin;scroll-snap-type:x proximity;padding-bottom:4px}
#garasi .emotes button,#mpEmotes button,#emoteBar button{flex:0 0 auto;scroll-snap-align:start;touch-action:pan-x}
#garasi .emotes button{width:46px;font-size:19px;padding:4px 0;border-radius:10px;
 border:2px solid #ffffff2e;background:#24365f;cursor:pointer}
#garasi .emotes button:hover{background:#ff382b}
#emoteBubble{position:fixed;right:16%;top:26%;z-index:44;font-size:64px;
 pointer-events:none;opacity:0;transform:scale(.5);transition:all .18s}
#emoteBubble.show{opacity:1;transform:scale(1.15) rotate(-6deg)}
#emoteBar{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:42;
 max-width:min(94vw,430px);background:rgba(16,24,48,.55);border-radius:14px;padding:5px}
#emoteBar button{width:42px;height:42px;font-size:21px;border-radius:12px;
 border:2px solid #fff6da55;background:rgba(16,24,48,.82);cursor:pointer;padding:0}
#emoteBar button:active{background:#ff382b}
.mp-toast{position:fixed;left:50%;top:17%;transform:translateX(-50%);z-index:47;
 background:rgba(16,24,48,.92);color:#fff6da;border:2px solid #ffd23e88;
 padding:8px 18px;border-radius:999px;font:700 19px inherit;pointer-events:none;
 animation:mpToast 2.6s forwards;white-space:nowrap}
@keyframes mpToast{0%{opacity:0;transform:translate(-50%,14px) scale(.8)}
 14%{opacity:1;transform:translate(-50%,0) scale(1.06)}
 24%{transform:translate(-50%,0) scale(1)}82%{opacity:1}
 100%{opacity:0;transform:translate(-50%,-16px)}}
@media (max-height:560px){
 #mabar{bottom:86px!important;max-height:62dvh}
 #garasi{top:104px}
 main{top:43%!important}
 #pilot{top:84%!important}
}
@media (max-width:700px){
 main{width:min(54vw,66vh)!important}
 #garasiBtn{top:56px;padding:7px 10px;font-size:12px}
 #mabar{bottom:96px!important}
}
`;
document.head.append(css);

export function svgIcon(name: string) {
  const paths: Record<string, string> = {
    flag: '<path d="M5 21V4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M5 4h13l-3 4 3 4H5z" fill="currentColor"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 1 5.6-3.6l-3 3 1.4 2.8 3.2-.7a4 4 0 0 1-5.2 4.4L7 21.8a2.1 2.1 0 0 1-3-3l9.4-9.5a4 4 0 0 1 1.1-2.8z" fill="currentColor"/>',
    crown: '<path d="M3 18h18l-1.6-9L14 13l-2-6-2 6-5.4-4z" fill="#ffd23e" stroke="#8a5a00" stroke-width="1.2"/>',
    chevD: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    chevR: '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  return `<svg class="ic" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">${paths[name] || ""}</svg>`;
}
const btn = document.createElement("button");
btn.id = "garasiBtn";
btn.innerHTML = svgIcon("wrench") + "<span>GARASI</span>";
btn.setAttribute("aria-label", "Garasi skin dan emot");
document.body.append(btn);

const panel = document.createElement("section");
panel.id = "garasi";
panel.hidden = true;
panel.setAttribute("aria-label", "Garasi");
panel.innerHTML = `
<h3 id="garasiTitle">GARASI — KARAKTER, KENDARAAN, EMOT</h3>
<div class="lbl">KARAKTER — MODEL BEDA</div>
<div class="sw" id="swChar"></div>
<div class="nm" id="nmChar"></div>
<div class="lbl">KENDARAAN — BANGAU &amp; WAHANA</div>
<div class="sw" id="swVeh"></div>
<div class="nm" id="nmVeh"></div>
<div class="lbl">EMOT — GESER, KETUK BUAT KIRIM</div>
<div class="emotes" id="emMenu"></div>`;
document.body.append(panel);

const bubble = document.createElement("div");
bubble.id = "emoteBubble";
document.body.append(bubble);
let bubbleTimer = 0;
export function showBubble(i: number) {
  bubble.textContent = EMOTES[i] ?? "😀";
  bubble.classList.add("show");
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove("show"), 1600) as unknown as number;
}

export function toast(text: string) {
  const d = document.createElement("div");
  d.className = "mp-toast";
  d.textContent = text;
  document.body.append(d);
  setTimeout(() => d.remove(), 2700);
}

function swatches(
  elId: string,
  skins: { name: string; css: string }[],
  get: () => number,
  set: (i: number) => void,
  nmId: string,
) {
  const wrap = document.getElementById(elId)!;
  const render = () => {
    wrap.innerHTML = "";
    skins.forEach((sk, i) => {
      const b = document.createElement("button");
      b.style.background = sk.css;
      b.textContent = sk.name.slice(0, 1); b.style.color = "#16244d"; b.style.fontWeight = "900";
      b.title = sk.name;
      b.setAttribute("aria-label", sk.name);
      if (i === get()) b.className = "on";
      b.onclick = () => {
        set(i);
        render();
        hooks?.onSkin();
      };
      wrap.append(b);
    });
    document.getElementById(nmId)!.textContent = skins[get()].name;
  };
  render();
  return render;
}

// Semua bar emot bisa digeser: sentuh (pan-x), roda mouse, dan seret mouse.
export function makeScrollable(el: HTMLElement) {
  el.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });
  let down = false, startX = 0, startScroll = 0, moved = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = true; moved = false; startX = e.clientX; startScroll = el.scrollLeft;
  });
  el.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    el.scrollLeft = startScroll - dx;
  });
  addEventListener("pointerup", () => (down = false));
  el.addEventListener("click", (e) => {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
  }, true);
}
export function initExtras(h: Hooks) {
  hooks = h;
  document.getElementById("garasiTitle")!.innerHTML =
    svgIcon("wrench") + "GARASI — KARAKTER, KENDARAAN, EMOT";
  btn.onclick = () => {
    panel.hidden = !panel.hidden;
  };
  swatches("swChar", charSkins, () => mySkin.char,
    (i) => setMySkin(i, mySkin.veh), "nmChar");
  swatches("swVeh", vehSkins, () => mySkin.veh,
    (i) => setMySkin(mySkin.char, i), "nmVeh");
  const em = document.getElementById("emMenu")!;
  makeScrollable(em);
  makeScrollable(document.getElementById("swChar")!);
  makeScrollable(document.getElementById("swVeh")!);
  EMOTES.forEach((e, i) => {
    const b = document.createElement("button");
    b.textContent = e;
    b.title = EMOTE_TEXT[i];
    b.setAttribute("aria-label", "Emot " + EMOTE_TEXT[i]);
    b.onclick = () => {
      showBubble(i);
      hooks.onEmote(i);
    };
    em.append(b);
  });
}

export function extrasTick() {
  const menu = R.state === "menu";
  btn.hidden = !menu;
  if (!menu) panel.hidden = true;
}

// Revisi menu: panel lebih jelas, tombol besar gampang diketuk di phone.
const menuCss = document.createElement("style");
menuCss.textContent = `
#mabar{border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.45)}
#mabar h3{background:#f6372b;margin:-10px -12px 9px;
 padding:8px 12px;border-radius:14px 14px 0 0;color:#fff}
#mabar.closed h3{margin:-10px -12px;border-radius:14px}
#garasi{border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.5)}
#garasi h3{background:#16244d;margin:-12px -12px 6px;
 padding:9px 12px;border-radius:14px 14px 0 0;color:#fff;font-size:13px}
#garasiBtn{background:#16244d!important;color:#fff!important;
 border-color:#ffffff88!important;box-shadow:0 6px 18px rgba(0,0,0,.4)}
#mpCreate,#mpStart{background:#f6372b!important}
#go{box-shadow:0 6px 0 #8c1d12}
`;
document.head.append(menuCss);

// Phone landscape: panel ringkas biar baris emot kelihatan penuh dan bisa digeser.
const phoneCss = document.createElement("style");
phoneCss.textContent = `
#mabar li{overflow:hidden}
#mabar li b{flex:none}
@media (max-height:560px){
 #garasi{top:96px;max-height:calc(100dvh - 104px);padding:9px}
 #garasi h3{margin:-9px -9px 4px;padding:7px 10px;font-size:12px}
 #garasi .lbl{margin:6px 0 3px;font-size:10px}
 #garasi .sw button{width:32px;height:32px}
 #garasi .nm{font-size:12px;margin-top:2px}
 #garasi .emotes button{width:40px;font-size:17px;padding:2px 0}
 #mabar{bottom:64px!important;max-height:calc(100dvh - 128px);padding:8px 10px}
 #mabar h3{margin:-8px -10px 6px;padding:6px 10px;font-size:14px}
 #mabar.closed h3{margin:-8px -10px}
 #mabar .code{font-size:20px!important}
 #mabar ul{margin:3px 0!important}
 #mabar li{font-size:13px;padding:2px 0}
 #mabar button{padding:5px 6px!important;font-size:13px}
 #mpEmotes button{flex-basis:40px!important;font-size:17px!important;padding:2px 0!important}
 #garasiBtn{top:48px;padding:6px 10px;font-size:12px}
}
`;
document.head.append(phoneCss);
const fixCss = document.createElement("style");
fixCss.textContent = `#mabar ul{padding-right:8px;box-sizing:border-box}
#mabar li{box-sizing:border-box;width:100%}
#mabar li b{margin-right:2px}`;
document.head.append(fixCss);
