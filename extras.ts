// Garasi skin + toko koin + Daily Reward (7 hari) + Rank Global + Volume Audio + Emot SVG flat arcade.
// Gaya flat poster merah/navy/krem, ikon SVG tajam, ZERO gradasi AI-slop, rapi di phone landscape + PC.
import { charSkins, vehSkins } from "./characters";
import { mySkin, setMySkin } from "./world";
import { courseNames } from "./courses";
import * as R from "./race";
import {
  cue,
  getAudioLevels,
  setMusicVolume,
  setSfxVolume,
  currentTrackTitle,
} from "./audio";
import {
  getCoins,
  isCharUnlocked,
  isVehUnlocked,
  charPrice,
  vehPrice,
  unlockChar,
  unlockVeh,
  getDailyStatus,
  claimDailyReward,
  DAILY_REWARDS,
  onProgressChange,
} from "./progression";
import {
  fetchLeaderboard,
  getPlayerId,
  getPlayerName,
  setPlayerName,
} from "./leaderboard";
import {
  getMyGuild,
  createGuild,
  joinGuild,
  leaveGuild,
  onGuildChange,
  GUILD_COLORS,
} from "./guild";
import { getUnlockedSkins } from "./progression";

export const EMOTES = [
  "HALO",
  "GAS",
  "MANTAP",
  "AWAS",
  "JUARA",
  "NGEBUT",
  "SUKA",
  "WKWK",
  "SANTAI",
  "PESTA",
  "YAHH",
  "GERAM",
  "SETUJU",
  "NOO",
  "MAKASIH",
  "PETIR",
];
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

type TradeOfferInput = {
  to: string;
  coins: number;
  skinKind?: "" | "char" | "veh";
  skinId?: number;
  wantCoins?: number;
};
type PendingTradeSummary = {
  id: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  coins: number;
  skinKind: "" | "char" | "veh";
  skinId: number;
  wantCoins: number;
};
type Hooks = {
  onSkin: () => void;
  onEmote: (i: number) => void;
  onGarasiOpen?: () => void;
  onToggleSound?: () => void;
  onGuildUpdate?: () => void;
  getOnlinePeers?: () => { id: string; name: string }[];
  getPendingTrades?: () => {
    incoming: PendingTradeSummary | null;
    outgoing: PendingTradeSummary | null;
  };
  onSendTrade?: (opts: TradeOfferInput) => void;
  onRespondTrade?: (tradeId: string, accept: boolean) => void;
};
let hooks: Hooks;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

// Ikon SVG flat untuk semua 16 emot (tajam di phone & PC, bukan emoji buram OS).
const EMOTE_SVG_BODY: string[] = [
  '<circle cx="12" cy="12" r="9.5" fill="#ffcb54" stroke="#11213e" stroke-width="1.8"/><circle cx="9" cy="10" r="1.4" fill="#11213e"/><circle cx="15" cy="10" r="1.4" fill="#11213e"/><path d="M8 14.2c1.2 2.4 6.8 2.4 8 0" fill="none" stroke="#11213e" stroke-width="2" stroke-linecap="round"/>',
  '<path d="M12.5 2.5C16.5 6.5 19 10 19 14a7 7 0 0 1-14 0c0-3 1.8-5.4 3.6-7.2-.2 1.8.6 3.1 1.7 3.6C10 7.2 10.7 4.4 12.5 2.5z" fill="#f6372b" stroke="#11213e" stroke-width="1.6" stroke-linejoin="round"/><path d="M12.3 10.5c1.8 1.8 2.7 3.2 2.7 4.9a3 3 0 0 1-6 0c0-1.4.8-2.6 1.7-3.4-.1.9.3 1.4.8 1.6.1-1.3.3-2.3.8-3.1z" fill="#ffcb54"/>',
  '<path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9z" fill="#ffcb54" stroke="#11213e" stroke-width="1.7" stroke-linejoin="round"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#ff8f42" stroke="#11213e" stroke-width="1.8"/><circle cx="9" cy="9.5" r="1.5" fill="#11213e"/><circle cx="15" cy="9.5" r="1.5" fill="#11213e"/><ellipse cx="12" cy="15.8" rx="2.6" ry="3.1" fill="#11213e"/>',
  '<path d="M6 4h12v4a6 6 0 0 1-12 0V4z" fill="#ffcb54" stroke="#11213e" stroke-width="1.7"/><path d="M6 5.5H3.5a2 2 0 0 0 0 4H6M18 5.5h2.5a2 2 0 0 1 0 4H18" fill="none" stroke="#ffcb54" stroke-width="2"/><path d="M12 14v4M8 20h8v-2H8z" fill="#ffcb54" stroke="#11213e" stroke-width="1.6"/>',
  '<path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M2 12.5h15.5a2.5 2.5 0 1 1-2.5 2.5M5 17h7.5a2 2 0 1 1-2 2" fill="none" stroke="#54e0ff" stroke-width="2.4" stroke-linecap="round"/>',
  '<path d="M12 20.5S3.5 15.2 3.5 9.2A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.5 2.8c0 6-8.5 11.3-8.5 11.3z" fill="#f6372b" stroke="#11213e" stroke-width="1.7" stroke-linejoin="round"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#ffcb54" stroke="#11213e" stroke-width="1.8"/><path d="M7.4 9.5l2.4 1.2-2.4 1.2M16.6 9.5l-2.4 1.2 2.4 1.2" fill="none" stroke="#11213e" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 14h9a4.5 4.5 0 0 1-9 0z" fill="#11213e"/><path d="M9.4 16.8a3 2 0 0 1 5.2 0z" fill="#f6372b"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#ffcb54" stroke="#11213e" stroke-width="1.8"/><rect x="4.6" y="8.4" width="6.2" height="4.4" rx="1.4" fill="#11213e"/><rect x="13.2" y="8.4" width="6.2" height="4.4" rx="1.4" fill="#11213e"/><path d="M10.8 10h2.4M8.5 15.6c1.5 1.4 5.5 1.4 7 0" fill="none" stroke="#11213e" stroke-width="1.8" stroke-linecap="round"/>',
  '<path d="M3 18h18l-1.5-9.5L14.5 13 12 6l-2.5 7-5-4.5z" fill="#ffcb54" stroke="#11213e" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="5.2" r="1.4" fill="#f6372b"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#7fc8ff" stroke="#11213e" stroke-width="1.8"/><circle cx="9" cy="10" r="1.4" fill="#11213e"/><circle cx="15" cy="10" r="1.4" fill="#11213e"/><path d="M8.4 16.6c1.2-2.1 6-2.1 7.2 0" fill="none" stroke="#11213e" stroke-width="1.9" stroke-linecap="round"/><path d="M16.8 12.2c1.2 1.8 1.2 3.2 0 3.2s-1.2-1.4 0-3.2z" fill="#2b84e8"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#f6372b" stroke="#11213e" stroke-width="1.8"/><path d="M7.2 8.8l3.2 1.6M16.8 8.8l-3.2 1.6" stroke="#11213e" stroke-width="2" stroke-linecap="round"/><circle cx="9.2" cy="11.4" r="1.2" fill="#fff6da"/><circle cx="14.8" cy="11.4" r="1.2" fill="#fff6da"/><path d="M8.5 16.4c1.2-1.6 5.8-1.6 7 0" fill="none" stroke="#11213e" stroke-width="2" stroke-linecap="round"/>',
  '<path d="M7 11v9H4v-9h3zm2 0 2.6-6.2A1.8 1.8 0 0 1 14.8 6l-.8 4h4.7a2 2 0 0 1 1.9 2.5l-1.4 5.5A2 2 0 0 1 17.3 19.5H9V11z" fill="#46dc82" stroke="#11213e" stroke-width="1.6" stroke-linejoin="round"/>',
  '<circle cx="12" cy="12" r="9.5" fill="#f6372b" stroke="#11213e" stroke-width="1.8"/><path d="M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6" stroke="#fff6da" stroke-width="2.6" stroke-linecap="round"/>',
  '<path d="M12 3l7.5 3.2v5.4c0 4.6-3.2 8-7.5 9.6-4.3-1.6-7.5-5-7.5-9.6V6.2z" fill="#4ce3e0" stroke="#11213e" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.6 12.2l2.3 2.4 4.6-4.8" fill="none" stroke="#11213e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M13.5 2L5.5 13h5.5l-1.5 9L18.5 11H13z" fill="#ffcb54" stroke="#11213e" stroke-width="1.7" stroke-linejoin="round"/>',
];

export function emoteSvg(i: number, size = 24) {
  const idx = Math.max(0, Math.min(EMOTE_SVG_BODY.length - 1, i | 0));
  return `<svg class="em-ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${EMOTE_SVG_BODY[idx]}</svg>`;
}

export function svgIcon(name: string, size = 16) {
  const paths: Record<string, string> = {
    flag: '<path d="M5 21V4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M5 4h13l-2.8 4 2.8 4H5z" fill="currentColor"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 1 5.6-3.6l-3 3 1.4 2.8 3.2-.7a4 4 0 0 1-5.2 4.4L7 21.8a2.1 2.1 0 0 1-3-3l9.4-9.5a4 4 0 0 1 1.1-2.8z" fill="currentColor"/>',
    crown: '<path d="M3 18h18l-1.6-9L14 13l-2-6-2 6-5.4-4z" fill="#ffcb54" stroke="#11213e" stroke-width="1.4" stroke-linejoin="round"/>',
    trophy: '<path d="M6 3h12v5a6 6 0 0 1-12 0V3z" fill="#ffcb54" stroke="#11213e" stroke-width="1.5"/><path d="M6 5H3a2 2 0 0 0 0 4h3M18 5h3a2 2 0 0 1 0 4h-3" fill="none" stroke="#ffcb54" stroke-width="2"/><path d="M12 14v4M8 21h8v-3H8z" fill="#ffcb54" stroke="#11213e" stroke-width="1.4"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1" fill="#f6372b" stroke="#fff6da" stroke-width="1.4"/><rect x="4.5" y="12" width="15" height="9" rx="1" fill="#ffcb54" stroke="#11213e" stroke-width="1.5"/><path d="M12 8v13" stroke="#f6372b" stroke-width="2.5"/><path d="M12 8C9 8 7 6.5 7 5s2-2 3.5-1L12 6l1.5-2C15 3 17 3.5 17 5s-2 3-5 3z" fill="#ffcb54" stroke="#11213e" stroke-width="1.2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2" fill="#11213e" stroke="#ffcb54" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#ffcb54" stroke-width="2.2"/><circle cx="12" cy="16" r="1.5" fill="#ffcb54"/>',
    check: '<path d="M5 13l4.2 4.2L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    dragon: '<path d="M3 18c1.5-5.5 4.8-9.5 9-10.5l2-3.5 2 3.5 4.5 1-2.8 3.6c1.6 1.6 2.1 3.7 1.5 5.9H3z" fill="#f6372b" stroke="#fff6da" stroke-width="1.4" stroke-linejoin="round"/><path d="M10.5 7.5L13 3.5l2.2 4" fill="#ffcb54"/><circle cx="15.2" cy="11" r="1.4" fill="#ffcb54"/>',
    music: '<path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="17.5" cy="16" r="2.5" fill="currentColor"/>',
    chevD: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    chevR: '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="currentColor" stroke-width="2.2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    coin: '<circle cx="12" cy="12" r="9.5" fill="#ffcb54" stroke="#11213e" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#b26a00" stroke-width="1.6"/><path d="M12 8.5v7" stroke="#b26a00" stroke-width="2" stroke-linecap="round"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    island: '<path d="M3 16c3-2 6-3 9-3s6 1 9 3l-2.5 3.5h-13z" fill="#46dc82" stroke="#11213e" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 6h10M8.5 9h7M9.5 6v8M14.5 6v8" stroke="#f6372b" stroke-width="2.2" stroke-linecap="round"/>',
    camera: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><circle cx="12" cy="14" r="3.4" fill="none" stroke="currentColor" stroke-width="2.1"/>',
    chat: '<path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><circle cx="8.5" cy="11" r="1.1" fill="currentColor"/><circle cx="12" cy="11" r="1.1" fill="currentColor"/><circle cx="15.5" cy="11" r="1.1" fill="currentColor"/>',
    exit: '<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 8l5 4-5 4M9 12h11" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
    hop: '<path d="M12 4v11M7 9l5-5 5 5M5 19h14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    micOff: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" opacity=".45"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M4 4l16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    guild: '<path d="M12 2.5L4.5 6v6c0 5 3.3 8.4 7.5 10 4.2-1.6 7.5-5 7.5-10V6z" fill="currentColor" stroke="#11213e" stroke-width="1.4"/><path d="M12 6.5l1.7 3.4 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" fill="#ffcb54"/>',
    trade: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    compass: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z" fill="#ffcb54" stroke="#11213e" stroke-width="1"/>',
    sun: '<circle cx="12" cy="12" r="4.5" fill="#ffcb54"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" fill="#ffcb54" stroke="currentColor" stroke-width="1.5"/>',
    rain: '<path d="M6.5 14h11a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 7.2 7.2 3.5 3.5 0 0 0 6.5 14z" fill="currentColor"/><path d="M8 17l-1 3.5M12 17l-1 3.5M16 17l-1 3.5" stroke="#54e0ff" stroke-width="2.2" stroke-linecap="round"/>',
    game: '<rect x="3" y="7" width="18" height="11" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7.5 12.5h4M9.5 10.5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15.5" cy="11.5" r="1.2" fill="#ffcb54"/><circle cx="17.5" cy="13.5" r="1.2" fill="#f6372b"/>',
    spark: '<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" fill="#ffcb54" stroke="#11213e" stroke-width="1.2"/>',
  };
  return `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${paths[name] || ""}</svg>`;
}

function charIconSvg(i: number) {
  const paths = [
    '<path d="M5 16a7 7 0 0 1 14 0v3H5z" fill="currentColor"/><rect x="7" y="11" width="10" height="4" rx="1.5" fill="#11213e"/><path d="M6 7l6 3 6-3" fill="none" stroke="currentColor" stroke-width="2"/>',
    '<path d="M4 15a8 8 0 0 1 16 0v3H4z" fill="currentColor"/><path d="M6 12h12l-2 3.5H8z" fill="#11213e"/><path d="M11 4l-2 4h3l-1 3 4-5h-3z" fill="#ffcb54"/>',
    '<path d="M3 18h18l-1.5-9.5-5 4-2.5-6-2.5 6-5-4z" fill="currentColor"/>',
    '<circle cx="12" cy="6.5" r="3" fill="currentColor"/><circle cx="17.2" cy="10.3" r="3" fill="currentColor"/><circle cx="15.2" cy="16.4" r="3" fill="currentColor"/><circle cx="8.8" cy="16.4" r="3" fill="currentColor"/><circle cx="6.8" cy="10.3" r="3" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="#11213e"/>',
    '<path d="M19 5C11 5 6 9.5 5 18c8.5-1 13-6 14-13z" fill="currentColor"/><path d="M5 19l9-9" stroke="#11213e" stroke-width="2" stroke-linecap="round"/>',
    '<path d="M12 2.5l2.7 5.8 6.3.8-4.6 4.4 1.1 6.3L12 16.8l-5.5 3 1.1-6.3L3 9.1l6.3-.8z" fill="currentColor"/>',
    '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>',
    '<path d="M5 13a7 7 0 0 1 14 0v6H5z" fill="currentColor"/><circle cx="9.5" cy="13" r="1.5" fill="#ffcb54"/><circle cx="14.5" cy="13" r="1.5" fill="#ffcb54"/>',
    '<path d="M12 3v3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="3" r="1.6" fill="#f6372b"/><rect x="5" y="7" width="14" height="12" rx="2.5" fill="currentColor"/><rect x="7.5" y="10.5" width="9" height="4.5" rx="1" fill="#11213e"/><circle cx="10" cy="12.7" r="1.3" fill="#21e6e3"/><circle cx="14" cy="12.7" r="1.3" fill="#21e6e3"/>',
    '<circle cx="12" cy="12.5" r="7.5" fill="currentColor"/><rect x="4.5" y="8" width="15" height="2.6" fill="#f6372b"/><rect x="7" y="11" width="10" height="3.6" rx="1.4" fill="#ffd9b3"/><circle cx="9.8" cy="12.8" r="1.1" fill="#11213e"/><circle cx="14.2" cy="12.8" r="1.1" fill="#11213e"/>',
    '<circle cx="12" cy="12" r="8" fill="currentColor"/><ellipse cx="12" cy="12" rx="5.5" ry="4.6" fill="#ffcb54" stroke="#11213e" stroke-width="1.5"/><path d="M9 10c1.2-1 3.2-1 4.4 0" stroke="#fff6da" stroke-width="1.5" stroke-linecap="round" fill="none"/>',
    '<path d="M3 13c2-5.5 6-7.5 9-7.5s7 2 9 7.5H3z" fill="currentColor"/><circle cx="12" cy="9.8" r="1.8" fill="#fff6da"/><rect x="5" y="13.5" width="14" height="2" rx="1" fill="#ffcb54"/><circle cx="14.5" cy="17.8" r="2" fill="currentColor"/>',
    '<path d="M13 3L6.5 16h11z" fill="currentColor"/><ellipse cx="12" cy="16.5" rx="9" ry="2.6" fill="currentColor"/><path d="M9 14h6" stroke="#ffcb54" stroke-width="2"/>',
    '<path d="M5 17a7 7 0 0 1 14 0v2H5z" fill="currentColor"/><path d="M6 5l6 6 6-6-2 7H8z" fill="#ffcb54"/><circle cx="12" cy="10" r="1.8" fill="#ffcb54"/>',
  ];
  return `<svg class="sw-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${paths[i] || paths[0]}</svg>`;
}

function vehIconSvg(i: number) {
  if (i < 8) {
    return '<svg class="sw-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 13l7-4 5-5 1.8 2-2.6 4 6.8 2.2-6 2.8 1.5 4.5-4.5-2.8-5.5 2.3 1.5-4.6z" fill="currentColor"/></svg>';
  }
  const paths: Record<number, string> = {
    8: '<path d="M4 17c1-5 4-9 8-10l2-3 2 3 4 1-2.5 3.5c1.5 1.5 2 3.5 1.5 5.5H4z" fill="currentColor"/><path d="M10 7l2-3 2 3" fill="#ffcb54"/><circle cx="14.5" cy="10.5" r="1.3" fill="#fff6da"/>',
    9: '<path d="M12 2.5c3.2 2.5 4.8 6 4.8 10.5v2.5H7.2V13c0-4.5 1.6-8 4.8-10.5z" fill="currentColor"/><path d="M7.2 13L4 17h3.2M16.8 13L20 17h-3.2" fill="#f6372b"/><circle cx="12" cy="10" r="2" fill="#54b9ff"/><path d="M10 16.5l2 5 2-5z" fill="#ff9b27"/>',
    10: '<ellipse cx="12" cy="9.5" rx="6.8" ry="7.2" fill="currentColor"/><path d="M9.5 16l1 3.5h3l1-3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="9.5" y="19" width="5" height="3" rx="0.8" fill="#9a6428"/>',
    11: '<path d="M3 11.5L21 4l-4.5 16-5.2-4.6L8 18.5v-4.8z" fill="currentColor" stroke="#11213e" stroke-width="1.2" stroke-linejoin="round"/>',
    12: '<path d="M5 14a7 6 0 0 1 14 0z" fill="currentColor"/><circle cx="19.5" cy="12" r="2.3" fill="currentColor"/><path d="M4 15.5h16M7 16l-1.5 3M17 16l1.5 3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    13: '<path d="M3 14.5L5.5 9h10l3.5 3.5 2 .8V16H3z" fill="currentColor"/><circle cx="7.5" cy="16.5" r="2.4" fill="#11213e"/><circle cx="16.5" cy="16.5" r="2.4" fill="#11213e"/>',
    14: '<path d="M5 19v-3l3-3V8.5C8 5.5 10.5 4 14 4h5v4.5h-3.5V10H18v2.5h-4.5V16l2.5 3h-3l-2-2.5L9 19H5z" fill="currentColor"/><circle cx="14.2" cy="6.4" r="1" fill="#fff6da"/>',
    15: '<circle cx="11.5" cy="13.5" r="6" fill="currentColor"/><circle cx="15.5" cy="9" r="3.4" fill="currentColor"/><path d="M14 5.5c.8-2 2.8-2 3.2 0" fill="#f6372b"/><path d="M18.6 8.5l3 1.2-3 1.2z" fill="#ff9b27"/><circle cx="16.3" cy="8.5" r="0.9" fill="#11213e"/>',
    16: '<path d="M5 19l2-7 5-4 4-4-1 5 5 2-2 3.5-3.5-.5L13 19H5z" fill="currentColor"/><path d="M13 6l4-4-1.5 5z" fill="#ffcb54"/>',
    17: '<path d="M3 12c3.5-5 9-5.5 13-2.5L21 7v10l-5-2.5C12 17.5 6.5 17 3 12z" fill="currentColor"/><circle cx="7.5" cy="11" r="1.2" fill="#11213e"/>',
  };
  return `<svg class="sw-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${paths[i] || ""}</svg>`;
}

function swatchInk(hex: string) {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16) || 0;
  const g = parseInt(c.slice(2, 4), 16) || 0;
  const b = parseInt(c.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 > 148 ? "#11213e" : "#fff6da";
}

const css = document.createElement("style");
css.textContent = `
/* --- Flat Arcade UI (merah/navy/krem, SVG tajam, ZERO gradasi AI-slop) --- */
main{width:min(41vw,65vh)!important;top:45%!important}
#pilot{left:60%!important;top:83.5%!important;z-index:20}

.ic,.em-ic,.sw-ic{display:inline-block;vertical-align:middle;flex:none;pointer-events:none}
.ic{margin-right:5px}

/* Scroll strip: sentuh pan-x penuh + scrollbar tipis jelas */
#mabar,#garasi,#dailyPanel,#rankPanel,#volPop{touch-action:pan-y}
#garasi .sw,#garasi .emotes,#mpEmotes,#emoteBar,#rankCourses,
#garasi .sw *,#garasi .emotes *,#mpEmotes *,#emoteBar *,#rankCourses *{
  touch-action:pan-x!important;
}
#garasi .sw,#garasi .emotes,#mpEmotes,#emoteBar,#rankCourses{
  display:flex;flex-wrap:nowrap;align-items:center;gap:6px;
  overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;
  scrollbar-width:thin;scrollbar-color:#ffcb54 #0d1730;
  padding:2px 2px 6px;overscroll-behavior-x:contain;
}
#garasi .sw::-webkit-scrollbar,#garasi .emotes::-webkit-scrollbar,
#mpEmotes::-webkit-scrollbar,#emoteBar::-webkit-scrollbar,#rankCourses::-webkit-scrollbar{height:5px}
#garasi .sw::-webkit-scrollbar-track,#garasi .emotes::-webkit-scrollbar-track,
#mpEmotes::-webkit-scrollbar-track,#emoteBar::-webkit-scrollbar-track,#rankCourses::-webkit-scrollbar-track{background:#0d1730;border-radius:3px}
#garasi .sw::-webkit-scrollbar-thumb,#garasi .emotes::-webkit-scrollbar-thumb,
#mpEmotes::-webkit-scrollbar-thumb,#emoteBar::-webkit-scrollbar-thumb,#rankCourses::-webkit-scrollbar-thumb{background:#ffcb54;border-radius:3px}

/* Mode selector solo di menu utama (di bawah pemilih map) — pas 5 tombol + scroll aman di phone sempit */
#modeRow{
  display:flex;align-items:center;justify-content:center;gap:4px;
  width:84%;margin:0 auto 2.2cqw;transform:skew(-9deg);
  overflow-x:auto;overflow-y:hidden;flex-wrap:nowrap;
  -webkit-overflow-scrolling:touch;scrollbar-width:none;
  padding-bottom:2px;touch-action:pan-x!important;
}
#modeRow::-webkit-scrollbar{display:none}
#modeRow button{
  flex:1 0 auto;padding:0.85cqw 1.05cqw;border-radius:0.8cqw;
  border:0.3cqw solid #11213e;background:#11213e;color:#fff6da;
  font:700 2.18cqw/1.1 "Barlow Condensed",sans-serif;letter-spacing:.04em;
  box-shadow:none;white-space:nowrap;touch-action:pan-x!important;
}
#modeRow button[data-smode="social"]{border-color:#21e6e3;color:#a8fffd}
#modeRow button.on{background:#ffcb54;color:#11213e;border-color:#11213e}
#modeRow button[data-smode="social"].on{background:#21e6e3;color:#11213e;border-color:#11213e}
#modeRow button:hover:not(.on){background:#243861}

/* Bilah tombol kanan atas menu (Koin, Garasi, Hadiah Harian, Rank Global) */
#menuTools{
  position:fixed;right:3%;top:calc(3% + max(36px,6vmin) + 8px);z-index:45;
  display:flex;align-items:center;gap:6px;flex-wrap:nowrap;
}
#walletPill{
  display:inline-flex;align-items:center;gap:4px;
  background:#11213e;color:#ffcb54;
  border:2.5px solid #ffcb54;border-radius:10px;
  padding:6px 10px;font:700 14px/1 "Racing Sans One",sans-serif;
  box-shadow:0 4px 0 #080f22;transform:skewX(-8deg);
}
#walletPill>*{transform:skewX(8deg)}
#walletPill .ic{margin-right:2px}
#menuTools button{
  position:relative;display:inline-flex;align-items:center;gap:3px;
  background:#11213e;color:#fff6da;
  border:2.5px solid #fff6da;border-radius:10px;
  padding:7px 11px;font:700 13px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.08em;cursor:pointer;
  box-shadow:0 4px 0 #080f22;transform:skewX(-8deg);white-space:nowrap;
}
#menuTools button>*{transform:skewX(8deg)}
#menuTools button:hover,#menuTools button:active{background:#f6372b;color:#fff6da}
#dailyBtn .dot{
  position:absolute;top:-5px;right:-4px;width:11px;height:11px;
  border-radius:50%;background:#ffcb54;border:2px solid #11213e;
  transform:none!important;
}
#dailyBtn .dot[hidden]{display:none}

/* Panel flat arcade umum (Garasi, Daily Reward, Rank Global) */
.side-card{
  position:fixed;right:14px;top:calc(3% + max(36px,6vmin) + 52px);z-index:52;
  width:min(334px,92vw);box-sizing:border-box;
  background:rgba(17,33,62,0.985);color:#fff6da;
  border:3px solid #fff6da;border-radius:12px;
  padding:0 11px 11px;box-shadow:0 6px 0 #080f22;
  max-height:calc(100dvh - 135px);overflow-y:auto;
}
.side-card .g-head{
  display:flex;align-items:center;justify-content:space-between;gap:6px;
  background:#f6372b;color:#fff6da;
  margin:0 -11px 8px;padding:7px 10px;
  border-bottom:2.5px solid #0b142b;
}
.side-card h3{
  display:flex;align-items:center;margin:0;
  font:700 14px/1 "Barlow Condensed",sans-serif;letter-spacing:.1em;
}
.side-card .head-coin{
  display:inline-flex;align-items:center;gap:3px;margin-left:auto;margin-right:6px;
  background:#11213e;color:#ffcb54;padding:3px 8px;border-radius:6px;
  border:1.5px solid #ffcb54;font:700 13px/1 "Racing Sans One",sans-serif;
}
.side-card .head-coin .ic{margin-right:2px}
.card-close{
  display:grid;place-items:center;width:28px;height:28px;padding:0;
  background:#11213e;color:#fff6da;border:2px solid #fff6da;border-radius:7px;
  box-shadow:none;cursor:pointer;flex:none;
}
.card-close .ic{margin:0}
.card-close:hover{background:#ffcb54;color:#11213e}

/* Garasi & Toko Koin */
#garasi .lbl-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:7px 0 4px}
#garasi .lbl{font-size:11px;letter-spacing:.12em;color:#ffcb54}
#garasi .nm{
  font:700 13px/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  color:#fff6da;background:#1e3157;padding:2px 7px;border-radius:5px;
  border:1.5px solid #3c5382;white-space:nowrap;
}
#garasi .sw button{
  position:relative;flex:0 0 42px;width:42px;height:42px;
  display:grid;place-items:center;padding:0;
  border-radius:9px;border:2.5px solid #0b142b;
  box-shadow:0 3px 0 #080f22;cursor:pointer;
}
#garasi .sw button.on{
  border-color:#ffcb54;outline:2px solid #fff6da;outline-offset:-4px;
  transform:translateY(-1px);
}
#garasi .sw button.locked{opacity:.82}
#garasi .sw button .lk{
  position:absolute;right:-3px;bottom:-3px;
  display:grid;place-items:center;width:18px;height:18px;
  background:#11213e;border:1.5px solid #ffcb54;border-radius:5px;
}
#garasi .sw button .lk .ic{margin:0}
#garasiBuyBar{
  display:flex;align-items:center;justify-content:space-between;gap:6px;
  background:#0a1328;border:2px solid #ffcb54;border-radius:8px;
  padding:6px 8px;margin:6px 0 2px;font-size:13px;
}
#garasiBuyBar .b-info{flex:1;min-width:0;line-height:1.15}
#garasiBuyBar .b-info strong{
  display:block;font:700 13px/1.1 "Barlow Condensed",sans-serif;
  color:#ffcb54;text-shadow:none;-webkit-text-stroke:0;
}
#garasiBuyBar .b-info small{color:#b8c7e6;font-size:11px}
#garasiBuyBtn{
  flex:none;display:inline-flex;align-items:center;gap:3px;
  padding:6px 10px;border-radius:7px;border:2px solid #0b142b;
  background:#1f9d58;color:#fff6da;font:700 13px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.06em;box-shadow:0 3px 0 #080f22;cursor:pointer;
}
#garasiBuyBtn:hover{background:#27b568}
#garasiBuyBtn.poor{background:#663344}
#garasiBuyBtn .ic{margin-right:2px}
#garasi .emotes button{
  flex:0 0 42px;width:42px;height:40px;
  display:grid;place-items:center;padding:0;
  border-radius:9px;border:2px solid #3c5382;
  background:#1d2f54;box-shadow:0 3px 0 #080f22;cursor:pointer;
}
#garasi .emotes button:hover,#garasi .emotes button:active{
  background:#f6372b;border-color:#ffcb54;
}

/* Daily Reward 7 Hari */
#dailyGrid{
  display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0 8px;
}
#dailyGrid .d-card{
  background:#1a2b4d;border:2px solid #3c5382;border-radius:8px;
  padding:6px 4px;text-align:center;font-size:12px;position:relative;
}
#dailyGrid .d-card.day7{grid-column:span 2;background:#263961;border-color:#ffcb54}
#dailyGrid .d-card.done{background:#12382b;border-color:#46dc82;color:#b8f7cf}
#dailyGrid .d-card.today{background:#f6372b;border-color:#ffcb54;color:#fff6da;box-shadow:0 3px 0 #080f22}
#dailyGrid .d-day{font-size:10px;letter-spacing:.1em;opacity:.88}
#dailyGrid .d-val{
  display:flex;align-items:center;justify-content:center;gap:2px;margin-top:3px;
  font:700 15px/1 "Racing Sans One",sans-serif;color:#ffcb54;
}
#dailyGrid .d-card.done .d-val{color:#59e88c}
#dailyGrid .d-val .ic{margin:0}
#dailyMeta{
  display:flex;align-items:center;justify-content:space-between;
  font-size:12px;color:#b8c7e6;margin-bottom:6px;
}
#dailyClaimBtn{
  width:100%;padding:9px 10px;border-radius:9px;
  border:2px solid #0b142b;background:#f6372b;color:#fff6da;
  font:700 15px/1.1 "Racing Sans One",sans-serif;letter-spacing:.05em;
  box-shadow:0 4px 0 #080f22;cursor:pointer;
}
#dailyClaimBtn:hover:not(:disabled){background:#ff4b36}
#dailyClaimBtn:disabled{background:#243861;color:#9eb0d4;cursor:default;box-shadow:none}

/* Rank Global */
#rankNameRow{display:flex;gap:6px;margin-bottom:6px}
#rankNameInput{
  flex:1;padding:6px 8px;border-radius:7px;border:2px solid #3c5382;
  background:#0a1328;color:#fff6da;font:700 13px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.08em;text-transform:uppercase;
}
#rankNameSave,#rankRefresh{
  flex:none;padding:6px 10px;border-radius:7px;border:2px solid #3c5382;
  background:#243861;color:#fff6da;font:700 12px/1 "Barlow Condensed",sans-serif;
  box-shadow:none;cursor:pointer;display:inline-flex;align-items:center;
}
#rankNameSave:hover,#rankRefresh:hover{background:#f6372b;border-color:#ffcb54}
#rankRefresh .ic{margin:0}
#rankTabs{display:flex;gap:5px;margin-bottom:5px}
#rankTabs button{
  flex:1;padding:6px;border-radius:7px;border:2px solid #3c5382;
  background:#1d2f54;color:#fff6da;font:700 12px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.08em;box-shadow:none;cursor:pointer;
}
#rankTabs button.on{background:#ffcb54;color:#11213e;border-color:#0b142b}
#rankCourses button{
  flex:0 0 auto;padding:4px 8px;border-radius:6px;border:1.5px solid #3c5382;
  background:#1a2b4d;color:#d6e2fa;font:700 11px/1 "Barlow Condensed",sans-serif;
  box-shadow:none;cursor:pointer;white-space:nowrap;
}
#rankCourses button.on{background:#f6372b;color:#fff6da;border-color:#ffcb54}
#rankList{
  list-style:none;margin:4px 0 0;padding:0;max-height:190px;overflow-y:auto;
  font-size:13px;
}
#rankList li{
  display:grid;grid-template-columns:26px 1fr auto auto;align-items:center;gap:6px;
  padding:5px 6px;border-bottom:1px solid #243861;
}
#rankList li.me{background:#2a1930;border-left:3px solid #ffcb54}
#rankList .rk-no{font:700 14px/1 "Racing Sans One",sans-serif;color:#ffcb54}
#rankList .rk-nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rankList .rk-pts{font-weight:700;color:#59e88c;white-space:nowrap}
#rankList .rk-tm{font-size:12px;color:#b8c7e6;white-space:nowrap}
#rankStatus{font-size:11px;color:#b8c7e6;margin-top:6px;display:flex;justify-content:space-between}

/* Volume Audio Popover */
#volPop{
  position:fixed;right:3%;top:calc(3% + max(36px,6vmin) + 8px);z-index:62;
  width:min(265px,86vw);background:#11213e;color:#fff6da;
  border:3px solid #fff6da;border-radius:12px;
  padding:0 11px 10px;box-shadow:0 6px 0 #080f22;
}
#volPop .g-head{
  display:flex;align-items:center;justify-content:space-between;
  background:#f6372b;color:#fff6da;margin:0 -11px 8px;padding:6px 10px;
  border-bottom:2.5px solid #0b142b;
}
#volPop h3{display:flex;align-items:center;margin:0;font:700 13px/1 "Barlow Condensed",sans-serif;letter-spacing:.1em}
#volPop .v-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0;font-size:13px}
#volPop .v-row label{width:54px;letter-spacing:.08em;color:#ffcb54}
#volPop input[type="range"]{
  flex:1;accent-color:#ffcb54;cursor:pointer;height:18px;
  touch-action:pan-x!important;
}
#volPop .v-pct{width:34px;text-align:right;font-size:12px;color:#fff6da}
#volPop .v-track{
  font-size:11px;color:#b8c7e6;background:#0a1328;border:1.5px solid #3c5382;
  border-radius:6px;padding:4px 7px;margin-bottom:6px;letter-spacing:.06em;
}
#volMuteBtn{
  width:100%;padding:7px;border-radius:8px;border:2px solid #0b142b;
  background:#243861;color:#fff6da;font:700 13px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.08em;box-shadow:0 3px 0 #080f22;cursor:pointer;
}
#volMuteBtn.muted{background:#f6372b}

/* Panel Mabar (flat arcade, 8 pemain + mode + tim + turnamen) */
#mabar{
  box-sizing:border-box;position:fixed;right:14px;bottom:68px;z-index:46;
  width:min(312px,90vw);color:#fff6da;
  background:rgba(17,33,62,0.985);border:3px solid #fff6da;border-radius:12px;
  padding:0 11px 10px;box-shadow:0 6px 0 #080f22;
  max-height:calc(100dvh - 150px);overflow-y:auto;
}
#mabar.closed{width:auto;padding:0;border-width:2.5px}
#mabar.closed>div{display:none}
#mabar h3{
  display:flex;align-items:center;justify-content:space-between;gap:6px;
  margin:0 -11px 8px;padding:8px 11px;
  background:#f6372b;color:#fff6da;
  font:700 15px/1 "Barlow Condensed",sans-serif;letter-spacing:.12em;
  border-bottom:2.5px solid #0b142b;cursor:pointer;user-select:none;
}
#mabar.closed h3{margin:0;padding:8px 13px;border-bottom:0;border-radius:9px}
#mabar h3 .mp-t-l{display:flex;align-items:center}
#mabar h3 .mp-chev{margin:0 0 0 4px}
#mabar input{
  width:100%;box-sizing:border-box;margin:0 0 7px;padding:7px 9px;
  border-radius:8px;border:2px solid #3c5382;background:#0a1328;
  color:#fff6da;font:700 14px/1.1 "Barlow Condensed",sans-serif;
  letter-spacing:.08em;text-transform:uppercase;
}
#mabar input:focus{outline:none;border-color:#ffcb54}
#mabar .row{display:flex;gap:6px;align-items:center}
#mabar button{
  flex:1;padding:7px 8px;border-radius:8px;
  border:2px solid #0b142b;box-shadow:0 3px 0 #080f22;
  cursor:pointer;font:700 13px/1.1 "Barlow Condensed",sans-serif;
  letter-spacing:.06em;background:#f6372b;color:#fff6da;
}
#mabar button.alt{background:#243861;border-color:#3c5382}
#mabar button.ok{background:#1f9d58;border-color:#0b142b}
#mabar button.team-red{background:#f6372b;border-color:#ffcb54}
#mabar button.team-blue{background:#2b84e8;border-color:#ffcb54}
#mabar button:hover:not(:disabled){background:#ff4b36}
#mabar button.ok:hover:not(:disabled){background:#27b568}
#mabar button.alt:hover:not(:disabled){background:#324c80}
#mabar button.team-blue:hover:not(:disabled){background:#3c95fa}
#mabar button:disabled{opacity:.48;cursor:default}
#mabar .code-bar{
  display:flex;align-items:center;justify-content:space-between;gap:5px;
  background:#0a1328;border:2px solid #3c5382;border-radius:8px;
  padding:4px 6px 4px 8px;margin:2px 0 6px;
}
#mabar .code{
  font:400 21px/1 "Racing Sans One",sans-serif;
  letter-spacing:.18em;color:#ffcb54;flex:1;text-align:center;
}
#mabar .mp-cap{
  font:700 12px/1 "Barlow Condensed",sans-serif;color:#11213e;
  background:#ffcb54;padding:3px 6px;border-radius:5px;flex:none;
}
#mabar #mpCopy{
  flex:0 0 auto;display:flex;align-items:center;gap:2px;
  padding:5px 7px;font-size:12px;background:#243861;border-color:#3c5382;
}
#mabar #mpCopy .ic{margin-right:3px}
#mabar .mp-modes{
  display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;
}
#mabar .mp-modes button{
  flex:1 1 auto;padding:4px 5px;font-size:11px;border-radius:6px;box-shadow:none;
}
#mabar .mp-modes button.on{background:#ffcb54;color:#11213e;border-color:#0b142b}
#mabar .mp-mode-badge{
  width:100%;text-align:center;padding:4px 6px;border-radius:6px;
  background:#1d2f54;border:1.5px solid #ffcb54;color:#ffcb54;
  font-size:12px;letter-spacing:.1em;
}
#mabar .mp-tinfo{
  background:#241c3c;border:1.5px solid #ffcb54;border-radius:6px;
  padding:4px 7px;margin-bottom:5px;font-size:11px;color:#ffcb54;text-align:center;
}
#mabar ul{
  list-style:none;margin:4px 0 6px;padding:0 4px 0 0;
  font-size:13px;max-height:118px;overflow-y:auto;
}
#mabar li{
  display:flex;align-items:center;gap:5px;padding:3px 4px;
  border-bottom:1px solid #243861;box-sizing:border-box;width:100%;
}
#mabar li:last-child{border-bottom:0}
#mabar li i{width:10px;height:10px;border-radius:50%;flex:none;border:1.5px solid #fff6da}
#mabar li .mp-tb{
  font-style:normal;font-size:10px;padding:1px 5px;border-radius:4px;
  color:#fff6da;letter-spacing:.06em;flex:none;
}
#mabar li .mp-tb.r{background:#f6372b}
#mabar li .mp-tb.b{background:#2b84e8}
#mabar li .mp-pname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
#mabar li .mp-pts{font-size:11px;color:#ffcb54;flex:none}
#mabar li b{
  flex:none;margin-left:auto;padding:1px 6px;border-radius:4px;
  font:700 11px/1.2 "Barlow Condensed",sans-serif;letter-spacing:.08em;
  color:#11213e;background:#59e88c;white-space:nowrap;
}
#mabar li b:empty{display:none}
#mabar .msg{min-height:14px;font-size:12px;color:#ff9e96;margin-top:5px}
#mabar .msg:empty{display:none}
#mabar .hint{font-size:11px;letter-spacing:.08em;color:#b8c7e6;margin-top:4px}
#mpEmotes button{
  flex:0 0 40px;width:40px;height:38px;
  display:grid;place-items:center;padding:0;
  background:#1d2f54;border:2px solid #3c5382;border-radius:8px;
}
#mpEmotes button:hover,#mpEmotes button:active{background:#f6372b;border-color:#ffcb54}

/* HUD Mode Badges (Boss Naga Bar, Team Score, Tournament Banner) */
#bossHud{
  position:absolute;top:2.8%;left:50%;transform:translateX(-50%) skew(-7deg);
  width:min(340px,46vw);background:#11213e;color:#fff6da;
  border:3px solid #ffcb54;padding:5px 10px;box-shadow:0 4px 0 #080f22;
  pointer-events:none;z-index:15;
}
#bossHud .bh-top{
  display:flex;align-items:center;justify-content:space-between;gap:6px;
  font:700 14px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;
  transform:skew(7deg);margin-bottom:4px;
}
#bossHud .bh-top span{display:flex;align-items:center;gap:4px}
#bossHud .bh-rage{background:#f6372b;color:#fff6da;padding:1px 6px;border-radius:4px;font-size:11px}
#bossHud .bh-bar{height:12px;background:#091124;border:2px solid #fff6da;overflow:hidden}
#bossHud .bh-fill{height:100%;background:#f6372b;transition:width .12s linear}
#bossHud.rage{animation:bossPulse 0.68s ease-in-out infinite;border-color:#ff5a1f}
#bossHud.rage .bh-fill{background:#ff9b27}
#bossHud.hit{border-color:#ffffff;background:#5c1622}
#bossHud.hit .bh-fill{background:#fff6a6}
@keyframes bossPulse{
  0%,100%{transform:translateX(-50%) skew(-7deg) scale(1)}
  50%{transform:translateX(-50%) skew(-7deg) scale(1.045)}
}

/* --- Social Island HUD & Photo Mode --- */
#socialHud{position:fixed;inset:0;pointer-events:none;z-index:35}
#socialHud button{pointer-events:auto}
#socialInfo{
  position:fixed;left:3%;top:3%;
  display:flex;align-items:center;gap:6px;flex-wrap:wrap;
  pointer-events:none;
}
.soc-pill{
  display:inline-flex;align-items:center;gap:5px;
  background:#11213e;color:#fff6da;
  border:2.5px solid #fff6da;border-radius:10px;
  padding:6px 12px;box-shadow:0 4px 0 #080f22;
  transform:skewX(-8deg);
  font:700 14px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;
}
.soc-pill>*{transform:skewX(8deg)}
.soc-pill.brand{background:#f6372b;border-color:#ffcb54}
.soc-pill.zone{background:#11213e;border-color:#21e6e3;color:#a8fffd}
.soc-pill.room{background:#1a2b4d;border-color:#ffcb54;color:#ffcb54}

#socialTopBtns{
  position:fixed;right:3%;top:calc(3% + max(36px,6vmin) + 8px);
  display:flex;align-items:center;gap:6px;
}
#socialTopBtns button{
  display:inline-flex;align-items:center;gap:4px;
  background:#11213e;color:#fff6da;
  border:2.5px solid #fff6da;border-radius:10px;
  padding:7px 11px;box-shadow:0 4px 0 #080f22;
  transform:skewX(-8deg);cursor:pointer;
  font:700 13px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;
  white-space:nowrap;
}
#socialTopBtns button>*{transform:skewX(8deg)}
#socialTopBtns button:hover,#socialTopBtns button:active{background:#f6372b;border-color:#ffcb54}
#socialTopBtns #socExitBtn{background:#f6372b;border-color:#fff6da}
#socialTopBtns #socExitBtn:hover{background:#ff5431}

#socZoneAction{
  position:fixed;left:50%;top:13%;transform:translateX(-50%) skewX(-8deg);
  display:inline-flex;align-items:center;gap:6px;
  background:#ffcb54;color:#11213e;
  border:3px solid #11213e;border-radius:10px;
  padding:7px 16px;box-shadow:0 4px 0 #080f22;
  font:700 15px/1 "Racing Sans One",sans-serif;letter-spacing:.04em;
  cursor:pointer;white-space:nowrap;
}
#socZoneAction:hover{background:#fff6da}

#socChatStrip{
  position:fixed;left:50%;bottom:64px;transform:translateX(-50%);
  max-width:min(58vw,480px);
  display:flex;align-items:center;gap:5px;flex-wrap:nowrap;
  overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;
  scrollbar-width:thin;scrollbar-color:#21e6e3 #0d1730;
  background:#11213ef0;border:2.5px solid #21e6e3;border-radius:10px;
  padding:5px 6px;box-shadow:0 4px 0 #080f22;
  pointer-events:auto;touch-action:pan-x!important;
}
#socChatStrip button{
  flex:0 0 auto;padding:5px 10px;border-radius:7px;
  border:1.5px solid #3c5382;background:#1d2f54;color:#fff6da;
  font:700 12px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.05em;
  box-shadow:none;white-space:nowrap;cursor:pointer;touch-action:pan-x!important;
}
#socChatStrip button:hover,#socChatStrip button:active{background:#f6372b;border-color:#ffcb54}

#socHelpPc{
  position:fixed;left:3%;bottom:14px;
  background:#11213ede;color:#fff6da;border:2px solid #3c5382;border-radius:8px;
  padding:5px 10px;font:700 12px/1.2 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  pointer-events:none;
}
#socTouch{display:none;position:fixed;inset:0;pointer-events:none}
#socPadLeft,#socPadRight{position:fixed;bottom:10px;display:flex;align-items:center;gap:6px;pointer-events:none}
#socPadLeft{left:var(--safe-l,12px);flex-direction:column;align-items:center;gap:4px}
#socPadLeft .soc-lr{display:flex;gap:6px}
#socPadRight{right:var(--safe-r,12px)}
#socTouch button{
  pointer-events:auto;display:grid;place-items:center;
  width:50px;height:44px;padding:0;border-radius:12px;
  background:#162444ee;color:#fff6da;
  border:2.5px solid #fff6da;box-shadow:0 4px 0 #080f22;
  font:700 13px/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;
}
#socTouch button.held,#socTouch button:active{background:#ffcb54;color:#11213e}
#socTouch #socHopBtn{
  width:62px;height:62px;border-radius:50%;background:#f6372b;
  font:700 12px/1 "Racing Sans One",sans-serif;
}

#photoBar{
  position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:70;
  display:flex;align-items:center;gap:8px;pointer-events:auto;
}
#photoBar button{
  display:inline-flex;align-items:center;gap:5px;
  background:#11213e;color:#fff6da;
  border:2.5px solid #fff6da;border-radius:11px;
  padding:9px 15px;box-shadow:0 4px 0 #080f22;
  font:700 14px/1 "Racing Sans One",sans-serif;cursor:pointer;
}
#photoBar #photoSnapBtn{background:#f6372b;border-color:#ffcb54}
#photoBar #photoSnapBtn:hover{background:#ff5431}
body.photo-mode header,
body.photo-mode #emoteBar,
body.photo-mode #socialInfo,
body.photo-mode #socialTopBtns,
body.photo-mode #socZoneAction,
body.photo-mode #socChatStrip,
body.photo-mode #socHelpPc,
body.photo-mode #socTouch,
body.photo-mode .soc-tag,
body.photo-mode .soc-bubble{display:none!important}

/* Floating name tag & speech/emote bubble di atas kepala pemain Social Island */
.soc-tag{
  position:fixed;z-index:32;transform:translate(-50%,-100%);pointer-events:none;
  background:#11213ef0;color:#fff6da;border:2px solid #ffcb54;
  font:700 12px/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  padding:3px 8px;border-radius:6px;white-space:nowrap;display:none;
  box-shadow:0 2px 0 #080f22;
}
.soc-bubble{
  position:fixed;z-index:34;transform:translate(-50%,-100%);pointer-events:none;
  display:none;align-items:center;gap:5px;
  background:#fff6da;color:#11213e;border:2.5px solid #11213e;border-radius:12px;
  padding:4px 10px;box-shadow:0 3px 0 #11213e;
  font:700 14px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.04em;
  white-space:nowrap;
}
.soc-bubble .em-ic{width:22px;height:22px}

#teamHud{
  position:absolute;top:2.8%;left:50%;transform:translateX(-50%) skew(-8deg);
  display:flex;align-items:center;gap:0;
  border:3px solid #11213e;box-shadow:0 4px 0 #080f22;
  font:700 16px/1 "Racing Sans One",sans-serif;pointer-events:none;z-index:15;
}
#teamHud .th-r{background:#f6372b;color:#fff6da;padding:6px 12px}
#teamHud .th-vs{background:#11213e;color:#ffcb54;padding:6px 8px;font-size:13px}
#teamHud .th-b{background:#2b84e8;color:#fff6da;padding:6px 12px}

#tourneyHud{
  position:absolute;top:2.8%;left:50%;transform:translateX(-50%) skew(-8deg);
  background:#11213e;color:#ffcb54;border:3px solid #ffcb54;
  padding:5px 14px;box-shadow:0 4px 0 #080f22;
  font:700 15px/1 "Barlow Condensed",sans-serif;letter-spacing:.1em;
  pointer-events:none;z-index:15;
}

/* Leaders compact 8-player & team markers */
#leaders.compact8 div{height:2.75vmin;line-height:2.35vmin;font-size:1.95vmin}
#leaders .tm-dot{display:inline-block;width:6px;height:100%;margin-right:4px;vertical-align:middle}
#leaders .tm-r{box-shadow:inset 4px 0 #f6372b}
#leaders .tm-b{box-shadow:inset 4px 0 #2b84e8}

/* Emote bubble & toast */
#emoteBubble{
  position:fixed;left:64%;top:20%;z-index:48;
  display:flex;align-items:center;gap:6px;
  background:#fff6da;color:#11213e;
  border:3px solid #11213e;border-radius:14px;
  padding:6px 12px;box-shadow:0 4px 0 #11213e;
  font:700 18px/1 "Racing Sans One",sans-serif;
  pointer-events:none;opacity:0;transform:scale(.6);
  transition:transform .16s,opacity .16s;
}
#emoteBubble.show{opacity:1;transform:scale(1) rotate(-4deg)}

/* Emote bar saat balapan & Social Island.
   Penting: background rgba(...,0.96) + isolation mencegah bug occlusion culling
   Y-flipped pada Chromium/WebGL ketika layer overflow-x:auto berada di atas canvas alpha. */
#emoteBar{
  position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:42;
  max-width:min(54vw,440px);
  background:rgba(17,33,62,0.96);border:2.5px solid #fff6da;border-radius:11px;
  padding:4px 5px 6px;box-shadow:0 4px 0 #080f22;
  isolation:isolate;
}
#emoteBar button{
  flex:0 0 40px;width:40px;height:38px;
  display:grid;place-items:center;padding:0;
  border-radius:8px;border:2px solid #3c5382;
  background:#1d2f54;box-shadow:none;cursor:pointer;
}
#emoteBar button:hover,#emoteBar button:active{background:#f6372b;border-color:#ffcb54}

.mp-toast{
  position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:66;
  display:flex;align-items:center;gap:7px;
  background:#11213e;color:#fff6da;
  border:2.5px solid #ffcb54;border-radius:10px;
  padding:6px 14px;box-shadow:0 4px 0 #080f22;
  font:700 16px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  pointer-events:none;animation:mpToast 2.5s forwards;white-space:nowrap;
}
@keyframes mpToast{
  0%{opacity:0;transform:translate(-50%,12px) scale(.86)}
  14%{opacity:1;transform:translate(-50%,0) scale(1.04)}
  24%{transform:translate(-50%,0) scale(1)}
  82%{opacity:1}
  100%{opacity:0;transform:translate(-50%,-14px)}
}
.mp-tag{
  position:fixed;z-index:30;transform:translate(-50%,-100%);pointer-events:none;
  background:#11213e;color:#fff6da;border:2px solid #ffcb54;
  font:700 12px/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  padding:3px 8px;border-radius:6px;white-space:nowrap;display:none;
}

/* Panel finish/jeda aman di phone pendek */
aside>div{max-height:92dvh;overflow-y:auto}
aside #nextRound{background:#f6372b;border:2px solid #ffcb54}

/* Coin badge terlihat di phone + PC */
#coinBadge{
  display:inline-flex;align-items:center;gap:4px;
  top:3%;left:calc(3% + 38vmin);
  background:#11213e;color:#ffcb54;
  border:0.4vmin solid #fff6da;box-shadow:0 0.36vmin #080f22;
  padding:0.6vmin 1.4vmin;transform:skew(-8deg);
  font:700 2.6vmin/1 "Racing Sans One",sans-serif;
}
#coinBadge>*{transform:skew(8deg)}
#coinsHud{display:flex;align-items:center;gap:5px;font-weight:800;margin-top:2px;color:#11213e}

/* --- Phone & layar pendek: ZERO tumpuk --- */
@media (pointer: coarse), (max-width: 950px) {
  main{width:min(calc(48vw - var(--safe-l, 14px)),74dvh)!important;top:49%!important}
  #pilot{left:56%!important;top:86%!important}
  #modeRow{width:96%;max-width:425px;margin:0 auto clamp(4px,1.4dvh,9px);gap:3px;justify-content:flex-start}
  #modeRow button{padding:clamp(4px,1.05dvh,7px) 5px;font-size:clamp(9.5px,2.75cqw,12px)}
  #socHelpPc{display:none}
  #socTouch{display:block}
  #socialInfo{left:var(--safe-l,10px);top:var(--safe-t,8px);gap:4px;max-width:56vw}
  .soc-pill{padding:4px 8px;font-size:11px;border-width:2px}
  #socialTopBtns{right:var(--safe-r,10px);top:calc(var(--safe-t,8px) + var(--top-btn,52px) + 8px);gap:10px}
  #socialTopBtns button{padding:8px 12px;font-size:13px;border-width:2px;min-height:56px}
  #socZoneAction{top:calc(var(--safe-t,8px) + var(--top-btn,44px) + 6px);font-size:12px;padding:5px 10px;border-width:2px}
  #socChatStrip{bottom:84px;max-width:min(48vw,320px);padding:4px 5px}
  #socChatStrip button{padding:6px 10px;font-size:12px}
  #socTouch button{width:64px;height:60px;border-width:2px}
  #socTouch #socHopBtn{width:92px;height:92px;font-size:11px}
  #menuTools{
    right:var(--safe-r, 10px);
    top:calc(var(--safe-t, 10px) + var(--top-btn, 44px) + 5px);
    gap:4px;
  }
  #walletPill{padding:4px 7px;font-size:12px;border-width:2px}
  #menuTools button{padding:8px 10px;font-size:12px;border-width:2px;min-height:48px}
  #menuTools .ic{width:13px;height:13px;margin-right:3px}
  .side-card{
    right:var(--safe-r, 10px);
    top:calc(var(--safe-t, 10px) + var(--top-btn, 44px) + 4px);
    width:min(310px,56vw);max-height:calc(100dvh - var(--top-btn, 44px) - 18px);
    padding:0 9px 8px;
  }
  .side-card .g-head{margin:0 -9px 5px;padding:5px 8px}
  .side-card h3{font-size:12px}
  #garasi .lbl-row{margin:4px 0 2px}
  #garasi .lbl{font-size:10px}
  #garasi .nm{font-size:11px;padding:1px 6px}
  #garasi .sw button{flex-basis:35px;width:35px;height:35px}
  #garasi .emotes button{flex-basis:36px;width:36px;height:34px}
  #dailyGrid{gap:4px;margin:4px 0 6px}
  #dailyGrid .d-card{padding:4px 2px}
  #dailyGrid .d-val{font-size:13px}
  #dailyClaimBtn{padding:6px 8px;font-size:13px}
  #rankList{max-height:115px;font-size:12px}
  #mabar{
    right:var(--safe-r, 10px);bottom:8px;
    width:min(298px,55vw);max-height:calc(100dvh - var(--top-btn, 44px) - 22px);
    padding:0 9px 8px;
  }
  #mabar h3{margin:0 -9px 5px;padding:6px 9px;font-size:13px}
  #mabar.closed h3{padding:6px 10px}
  #mabar input{padding:5px 8px;font-size:13px;margin-bottom:5px}
  #mabar button{padding:5px 6px;font-size:12px}
  #mabar .code{font-size:18px}
  #mabar ul{max-height:66px;margin:3px 0 4px;font-size:12px}
  #mabar li{padding:2px 2px}
  #mpHint{display:none}
  #mpEmotes button{flex-basis:36px;width:36px;height:34px}
  #emoteBar{bottom:6px;max-width:min(42vw,290px);padding:3px 4px 5px}
  #emoteBar button{flex-basis:56px;width:56px;height:54px}
  body:has(#emoteBar:not([hidden])) #hint{bottom:calc(var(--safe-b, 20px) + 42px)}
  #coinBadge{
    top:var(--safe-t, 10px);
    left:calc(var(--safe-l, 14px) + 3.6 * var(--top-hud, 46px));
    padding:4px 9px;font-size:clamp(12px,3.2dvh,18px);
    border-width:2px;
  }
  #bossHud{top:var(--safe-t, 8px);width:min(230px,38vw);padding:3px 7px;border-width:2px}
  #bossHud .bh-top{font-size:11px;margin-bottom:2px}
  #bossHud .bh-bar{height:8px}
  #teamHud{top:var(--safe-t, 8px);font-size:12px;border-width:2px}
  #teamHud .th-r,#teamHud .th-b{padding:4px 8px}
  #teamHud .th-vs{padding:4px 5px;font-size:10px}
  #tourneyHud{top:var(--safe-t, 8px);font-size:11px;padding:4px 9px;border-width:2px}
  #volPop{top:calc(var(--safe-t, 10px) + var(--top-btn, 44px) + 4px);right:var(--safe-r, 10px)}
}
@media (max-width: 680px) {
  #pilot{left:54%!important;font-size:clamp(13px,2.2vmin,20px)}
  #pilot #pick{min-width:86px;padding:0 0.45em}
  #pilot button{height:38px;min-width:34px}
  #walletPill span{font-size:11px}
}
@media (max-height: 340px) {
  #modeRow{margin-bottom:3px}
  #modeRow button{padding:2px 2px;font-size:10px}
}
/* --- 4K / UHD Display Support (proporsional tajam di 2560x1440 - 3840x2160) --- */
@media (min-width: 2400px) and (pointer: fine) {
  #menuTools{gap:14px;top:calc(3% + max(36px,6vmin) + 18px)}
  #walletPill{padding:12px 22px;border-width:4px;border-radius:16px;font-size:28px;gap:8px;box-shadow:0 8px 0 #080f22}
  #menuTools button{padding:14px 24px;border-width:4px;border-radius:16px;font-size:26px;gap:8px;box-shadow:0 8px 0 #080f22}
  #menuTools .ic,#walletPill .ic{width:28px;height:28px}
  .soc-pill{padding:12px 24px;border-width:4px;border-radius:16px;font-size:28px;gap:10px;box-shadow:0 8px 0 #080f22}
  .soc-pill .ic{width:28px;height:28px}
  #socialInfo{gap:14px}
  #socialTopBtns{top:calc(3% + max(36px,6vmin) + 18px);gap:14px}
  #socialTopBtns button{padding:14px 24px;border-width:4px;border-radius:16px;font-size:26px;gap:8px;box-shadow:0 8px 0 #080f22}
  #socialTopBtns .ic{width:26px;height:26px}
  #socHelpPc{bottom:28px;padding:10px 20px;border-width:3px;border-radius:12px;font-size:24px}
  #socZoneAction{padding:14px 32px;border-width:5px;border-radius:16px;font-size:30px;box-shadow:0 8px 0 #080f22}
  #socChatStrip{bottom:124px;max-width:min(58vw,960px);padding:10px 12px;gap:10px;border-width:4px;border-radius:16px}
  #socChatStrip button{padding:10px 18px;font-size:24px;border-width:3px;border-radius:12px}
  .soc-tag{font-size:24px;padding:6px 16px;border-width:3px;border-radius:10px}
  .soc-bubble{font-size:28px;padding:8px 20px;border-width:4px;border-radius:20px;gap:10px}
  .soc-bubble .em-ic{width:42px;height:42px}
  #emoteBar{bottom:22px;max-width:min(54vw,880px);padding:8px 10px 12px;gap:12px;border-width:4px;border-radius:18px;box-shadow:0 8px 0 #080f22}
  #emoteBar button{flex:0 0 76px;width:76px;height:72px;border-width:3px;border-radius:14px}
  #emoteBar .em-ic{width:44px;height:44px}
  #photoBar{bottom:32px;gap:16px}
  #photoBar button{padding:18px 30px;border-width:4px;border-radius:18px;font-size:28px}
  #bossHud{width:min(680px,46vw);padding:10px 20px;border-width:5px;box-shadow:0 8px 0 #080f22}
  #bossHud .bh-top{font-size:28px;margin-bottom:8px}
  #bossHud .bh-bar{height:22px;border-width:3px}
  #teamHud{font-size:32px;border-width:5px;box-shadow:0 8px 0 #080f22}
  #teamHud .th-r,#teamHud .th-b{padding:12px 24px}
  #teamHud .th-vs{padding:12px 16px;font-size:24px}
  #tourneyHud{font-size:30px;padding:10px 28px;border-width:5px}
  #mabar{right:28px;bottom:130px;width:min(600px,32vw);padding:0 20px 20px;border-width:5px;border-radius:18px;box-shadow:0 10px 0 #080f22}
  #mabar h3{margin:0 -20px 14px;padding:14px 20px;font-size:28px}
  #mabar input,#mabar button{font-size:24px;padding:12px 16px;border-radius:12px}
  #mabar .code{font-size:38px}
  #mabar ul{font-size:24px;max-height:240px}
  .side-card{right:28px;width:min(620px,36vw);border-width:5px;border-radius:18px;padding:0 20px 20px}
  .side-card h3{font-size:26px}
  .mp-toast{font-size:30px;padding:12px 28px;border-width:4px;border-radius:16px}
  .mp-tag{font-size:24px;padding:6px 16px;border-width:3px;border-radius:10px}
}
/* Guild, Voice PTT, Trade, Expanded Social Island HUD, Minimap, Mini Game, Event Banner & Racing Split Time */
.mp-gb{font-size:10px;padding:1px 4px;border:1.5px solid #ffcb54;border-radius:4px;white-space:nowrap;flex:none}
.mp-spk{display:inline-flex;align-items:center;color:#46dc82;animation:spkPulse .7s infinite;flex:none}
.mp-spk .ic{margin:0}
@keyframes spkPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.22)}}
#mabar button.mp-mic.talking{background:#46dc82;color:#11213e;border-color:#fff6da}

/* Guild & Trade side-cards */
.g-colors{display:flex;gap:6px;margin:5px 0 8px}
.g-colors button{
  flex:1;height:30px;border-radius:7px;border:2.5px solid #0b142b;padding:0;box-shadow:0 2px 0 #080f22;cursor:pointer;
}
.g-colors button.on{border-color:#fff6da;outline:2px solid #ffcb54;outline-offset:-4px}
.g-input-row{display:flex;gap:6px;margin:5px 0}
.g-input-row input,.g-input-row select{
  flex:1;min-width:0;padding:7px 8px;border-radius:7px;border:2px solid #3c5382;
  background:#0a1328;color:#fff6da;font:700 13px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
}
.g-btn{
  flex:none;padding:7px 11px;border-radius:8px;border:2px solid #0b142b;
  background:#f6372b;color:#fff6da;font:700 13px/1.1 "Barlow Condensed",sans-serif;
  letter-spacing:.06em;box-shadow:0 3px 0 #080f22;cursor:pointer;
}
.g-btn.alt{background:#243861;border-color:#3c5382}
.g-btn.ok{background:#1f9d58}
.g-btn:hover{filter:brightness(1.12)}
.g-badge-box{
  background:#0a1328;border:2.5px solid #ffcb54;border-radius:9px;padding:8px 10px;margin:6px 0;
}
.g-badge-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
.g-badge-name{font:700 18px/1.1 "Racing Sans One",sans-serif;letter-spacing:.04em}
.g-badge-code{background:#11213e;border:1.5px solid #ffcb54;color:#ffcb54;padding:3px 7px;border-radius:6px;font-size:13px}
.g-members{margin:6px 0 0;padding:0;list-style:none;font-size:12px;max-height:92px;overflow-y:auto;color:#d6e2fa}
.g-members li{padding:2px 0;border-bottom:1px solid #22345a}
.g-msg{font-size:12px;color:#ffcb54;margin-top:5px;min-height:14px}

#tradeIncomingPopup{
  position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:68;
  width:min(330px,90vw);background:#11213e;color:#fff6da;
  border:3px solid #ffcb54;border-radius:12px;padding:10px 12px;
  box-shadow:0 8px 0 #080f22;
}
#tradeIncomingPopup h4{margin:0 0 6px;font:700 15px/1.1 "Racing Sans One",sans-serif;color:#ffcb54}
#tradeIncomingPopup p{margin:0 0 8px;font-size:14px;line-height:1.25}
#tradeIncomingPopup .row{display:flex;gap:8px}
#tradeIncomingPopup .row button{flex:1;min-height:44px}

/* Social Island Minimap + District Drawer + Mini Game HUD + Event Banner + Voice PTT */
#socMinimapWrap{
  position:fixed;left:3%;top:calc(3% + 44px);z-index:37;
  display:flex;flex-direction:column;align-items:center;gap:4px;
  pointer-events:auto;
}
#socMinimap{
  position:relative!important;inset:auto!important;
  width:136px;height:136px;border-radius:50%;
  background:rgba(17,33,62,0.92);border:3px solid #ffcb54;
  box-shadow:0 4px 0 #080f22;cursor:pointer;display:block;
}
#socMinimapLbl{
  background:#11213ee8;color:#ffcb54;border:1.5px solid #ffcb54;border-radius:6px;
  padding:2px 7px;font:700 11px/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;
  pointer-events:none;
}

#socDrawer{
  position:fixed;right:3%;top:calc(3% + max(36px,6vmin) + 52px);z-index:44;
  width:min(310px,86vw);background:rgba(17,33,62,0.97);color:#fff6da;
  border:3px solid #fff6da;border-radius:12px;padding:8px 10px 10px;
  box-shadow:0 6px 0 #080f22;pointer-events:auto;
  max-height:calc(100dvh - 150px);overflow-y:auto;
}
#socDrawer .sd-sec{margin-bottom:8px}
#socDrawer .sd-sec:last-child{margin-bottom:0}
#socDrawer .sd-ttl{
  font:700 11px/1 "Barlow Condensed",sans-serif;letter-spacing:.12em;color:#ffcb54;margin-bottom:5px;
}
#socDrawer .sd-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
#socDrawer .sd-grid button{
  display:flex;align-items:center;justify-content:center;gap:4px;
  min-height:44px;padding:6px 8px;border-radius:8px;
  border:2px solid #3c5382;background:#1d2f54;color:#fff6da;
  font:700 12px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.06em;
  box-shadow:0 3px 0 #080f22;cursor:pointer;
}
#socDrawer .sd-grid button:hover,#socDrawer .sd-grid button:active{background:#f6372b;border-color:#ffcb54}
#socDrawer .sd-grid button.on{background:#ffcb54;color:#11213e;border-color:#0b142b}

#socEventBanner{
  position:fixed;left:50%;top:3%;transform:translateX(-50%) skewX(-8deg);z-index:38;
  background:#f6372b;color:#fff6da;border:2.5px solid #ffcb54;border-radius:10px;
  padding:5px 14px;box-shadow:0 4px 0 #080f22;text-align:center;
  pointer-events:none;max-width:min(440px,50vw);
}
#socEventBanner>*{transform:skewX(8deg)}
#socEventBanner strong{display:block;font:700 15px/1.05 "Racing Sans One",sans-serif;color:#ffcb54;-webkit-text-stroke:0;text-shadow:none}
#socEventBanner small{display:block;font-size:12px;color:#fff6da;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

#socMgHud{
  position:fixed;left:50%;top:calc(3% + 50px);transform:translateX(-50%);z-index:39;
  display:flex;align-items:center;gap:8px;
  background:#11213ef2;color:#fff6da;border:2.5px solid #21e6e3;border-radius:10px;
  padding:5px 10px;box-shadow:0 4px 0 #080f22;pointer-events:auto;
}
#socMgHud .mg-txt{font:700 14px/1.15 "Barlow Condensed",sans-serif;letter-spacing:.05em;white-space:nowrap}
#socMgHud .mg-txt b{color:#ffcb54}
#socMgStopBtn{
  padding:5px 10px;border-radius:7px;border:2px solid #0b142b;
  background:#f6372b;color:#fff6da;font:700 12px/1 "Barlow Condensed",sans-serif;
  box-shadow:none;cursor:pointer;min-height:36px;
}

/* Pancing Koi Timing Bar */
#socFishBar{
  position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:43;
  width:min(340px,54vw);background:#11213ef5;color:#fff6da;
  border:3px solid #21e6e3;border-radius:12px;padding:8px 10px;
  box-shadow:0 5px 0 #080f22;pointer-events:auto;text-align:center;
}
#socFishTrack{
  position:relative;height:20px;background:#0a1328;border:2px solid #fff6da;
  border-radius:8px;overflow:hidden;margin:6px 0 8px;
}
#socFishZone{position:absolute;top:0;bottom:0;background:#ffcb54;border-left:2px solid #fff6da;border-right:2px solid #fff6da}
#socFishCursor{
  position:absolute;top:-2px;bottom:-2px;width:8px;margin-left:-4px;
  background:#f6372b;border:2px solid #fff6da;border-radius:3px;
}
#socFishPullBtn{
  width:100%;min-height:48px;border-radius:9px;border:2.5px solid #0b142b;
  background:#f6372b;color:#fff6da;font:700 17px/1 "Racing Sans One",sans-serif;
  box-shadow:0 4px 0 #080f22;cursor:pointer;
}
#socFishPullBtn:active{background:#ffcb54;color:#11213e}
#socFishMsg{font-size:12px;color:#a8fffd;letter-spacing:.05em}

/* Voice PTT Button in Social Island HUD */
#socMicBtn{
  pointer-events:auto;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  width:68px;height:68px;border-radius:50%;padding:4px;
  background:#162444ee;color:#fff6da;border:2.5px solid #fff6da;
  box-shadow:0 4px 0 #080f22;font:700 11px/1 "Barlow Condensed",sans-serif;
  letter-spacing:.05em;cursor:pointer;
}
#socMicBtn.talking{background:#46dc82;color:#11213e;border-color:#ffcb54;transform:scale(1.06)}
#socMicBtn.solo-off{opacity:.65;border-color:#7c8fb5}
#socMicBtn .ic{margin:0}
#socPadRight{display:flex;align-items:flex-end;gap:10px}

/* Split Time Checkpoint Badge saat balapan */
#splitBadge{
  position:absolute;left:50%;top:18.5%;transform:translateX(-50%) skew(-8deg);z-index:16;
  background:#11213ef0;color:#fff6da;border:2.5px solid #ffcb54;
  padding:4px 12px;box-shadow:0 4px 0 #080f22;pointer-events:none;
  font:700 15px/1.1 "Barlow Condensed",sans-serif;letter-spacing:.06em;white-space:nowrap;
}
#splitBadge.fast{border-color:#46dc82;color:#7dffb0}
#splitBadge.slow{border-color:#ff6b5c;color:#ffaba3}

/* Info strip singkat Social Island di menu utama */
#socialMenuHint{
  display:inline-block;margin-top:6px;padding:3px 10px;border-radius:8px;
  background:#11213ee0;color:#a8fffd;border:1.5px solid #21e6e3;
  font-size:clamp(10px,2.3cqw,14px);letter-spacing:.05em;
}

body.photo-mode #socMinimapWrap,
body.photo-mode #socDrawer,
body.photo-mode #socEventBanner,
body.photo-mode #socMgHud,
body.photo-mode #socFishBar,
body.photo-mode #socMicBtn{display:none!important}

@media (pointer: coarse), (max-width: 950px) {
  #socMinimapWrap{left:var(--safe-l,10px);top:calc(var(--safe-t,8px) + 34px)}
  #socMinimap{width:88px;height:88px;border-width:2px}
  #socMinimapLbl{font-size:9px;padding:1px 5px}
  #socDrawer{
    right:var(--safe-r,10px);top:calc(var(--safe-t,8px) + var(--top-btn,52px) + 68px);
    width:min(280px,62vw);max-height:calc(100dvh - 140px);padding:6px 8px 8px;
  }
  #socDrawer .sd-grid button{min-height:56px;font-size:12px}
  #socEventBanner{
    top:var(--safe-t,8px);max-width:44vw;padding:3px 9px;border-width:2px;
  }
  #socEventBanner strong{font-size:12px}
  #socEventBanner small{font-size:10px}
  #socMgHud{top:calc(var(--safe-t,8px) + 42px);padding:4px 8px;gap:6px}
  #socMgHud .mg-txt{font-size:12px}
  #socMgStopBtn{min-height:42px;padding:4px 9px}
  #socFishBar{bottom:84px;width:min(255px,44vw);padding:6px 8px}
  #socFishPullBtn{min-height:56px;font-size:15px}
  #socMicBtn{width:64px;height:64px;font-size:10px}
  #socPadRight{gap:8px;align-items:center}
  #splitBadge{top:calc(var(--safe-t,8px) + var(--top-btn,52px) + 30px);font-size:12px;padding:3px 9px}
}
@media (min-width: 2400px) and (pointer: fine) {
  #socMinimap{width:230px;height:230px;border-width:5px}
  #socMinimapLbl{font-size:20px;padding:4px 12px}
  #socEventBanner strong{font-size:28px}
  #socEventBanner small{font-size:22px}
  #socMicBtn{width:110px;height:110px;font-size:20px;border-width:4px}
}
`;
document.head.append(css);

// ---------- Top-right Menu Utility Bar ----------
const menuTools = document.createElement("div");
menuTools.id = "menuTools";
menuTools.innerHTML = `
<div id="walletPill" title="Total Koin">${svgIcon("coin", 15)}<span id="walletVal">0</span></div>
<button id="garasiBtn" type="button" aria-label="Garasi skin dan emot">${svgIcon("wrench", 14)}<span>GARASI</span></button>
<button id="dailyBtn" type="button" aria-label="Hadiah harian koin">${svgIcon("gift", 14)}<span>HADIAH</span><i class="dot" id="dailyDot" hidden></i></button>
<button id="guildBtn" type="button" aria-label="Guild pemain">${svgIcon("guild", 14)}<span>GUILD</span></button>
<button id="rankBtn" type="button" aria-label="Rank global">${svgIcon("trophy", 14)}<span>RANK</span></button>`;
document.body.append(menuTools);

// ---------- Garasi Panel (with Coin Shop) ----------
const garasiPanel = document.createElement("section");
garasiPanel.id = "garasi";
garasiPanel.className = "side-card";
garasiPanel.hidden = true;
garasiPanel.setAttribute("aria-label", "Garasi");
garasiPanel.innerHTML = `
<div class="g-head">
  <h3 id="garasiTitle">${svgIcon("wrench", 15)}GARASI</h3>
  <span class="head-coin" id="garasiCoins">${svgIcon("coin", 14)}<span>0</span></span>
  <button id="garasiClose" class="card-close" type="button" aria-label="Tutup garasi">${svgIcon("close", 15)}</button>
</div>
<div class="lbl-row"><div class="lbl">KARAKTER (14)</div><div class="nm" id="nmChar"></div></div>
<div class="sw" id="swChar"></div>
<div class="lbl-row"><div class="lbl">KENDARAAN (18)</div><div class="nm" id="nmVeh"></div></div>
<div class="sw" id="swVeh"></div>
<div id="garasiBuyBar" hidden>
  <div class="b-info"><strong id="buyTitle"></strong><small id="buySub"></small></div>
  <button id="garasiBuyBtn" type="button"></button>
</div>
<div class="lbl-row"><div class="lbl">EMOT (16 — GESER)</div></div>
<div class="emotes" id="emMenu"></div>`;
document.body.append(garasiPanel);

// ---------- Daily Reward Panel ----------
const dailyPanel = document.createElement("section");
dailyPanel.id = "dailyPanel";
dailyPanel.className = "side-card";
dailyPanel.hidden = true;
dailyPanel.setAttribute("aria-label", "Hadiah harian");
dailyPanel.innerHTML = `
<div class="g-head">
  <h3>${svgIcon("gift", 15)}HADIAH HARIAN</h3>
  <span class="head-coin" id="dailyCoins">${svgIcon("coin", 14)}<span>0</span></span>
  <button id="dailyClose" class="card-close" type="button" aria-label="Tutup hadiah">${svgIcon("close", 15)}</button>
</div>
<div id="dailyMeta"><span id="dailyStreak"></span><span id="dailyNote">Klaim 1× per hari</span></div>
<div id="dailyGrid"></div>
<button id="dailyClaimBtn" type="button">KLAIM HADIAH</button>`;
document.body.append(dailyPanel);

// ---------- Global Rank Panel ----------
const rankPanel = document.createElement("section");
rankPanel.id = "rankPanel";
rankPanel.className = "side-card";
rankPanel.hidden = true;
rankPanel.setAttribute("aria-label", "Rank Global");
rankPanel.innerHTML = `
<div class="g-head">
  <h3>${svgIcon("trophy", 15)}RANK GLOBAL</h3>
  <button id="rankRefresh" type="button" aria-label="Muat ulang rank" title="Muat ulang">${svgIcon("refresh", 14)}</button>
  <button id="rankClose" class="card-close" type="button" aria-label="Tutup rank">${svgIcon("close", 15)}</button>
</div>
<div id="rankNameRow">
  <input id="rankNameInput" maxlength="12" placeholder="NAMA RANK" autocomplete="off">
  <button id="rankNameSave" type="button">SIMPAN</button>
</div>
<div id="rankTabs">
  <button type="button" data-rsort="points" class="on">TOP POIN</button>
  <button type="button" data-rsort="time">WAKTU TERBAIK</button>
</div>
<div id="rankCourses"></div>
<ol id="rankList"></ol>
<div id="rankStatus"><span id="rankSrc">Memuat…</span><span id="rankMine"></span></div>`;
document.body.append(rankPanel);

// ---------- Volume & Audio Popover ----------
const volPop = document.createElement("section");
volPop.id = "volPop";
volPop.hidden = true;
volPop.setAttribute("aria-label", "Volume musik dan efek");
volPop.innerHTML = `
<div class="g-head">
  <h3>${svgIcon("music", 14)}MUSIK &amp; SUARA</h3>
  <button id="volClose" class="card-close" type="button" aria-label="Tutup volume">${svgIcon("close", 14)}</button>
</div>
<div class="v-track" id="volTrack">LAGU: KAZE NO UTA (PROSEDURAL)</div>
<div class="v-row">
  <label for="volMusic">MUSIK</label>
  <input id="volMusic" type="range" min="0" max="100" step="5">
  <span class="v-pct" id="volMusicPct">80%</span>
</div>
<div class="v-row">
  <label for="volSfx">SFX</label>
  <input id="volSfx" type="range" min="0" max="100" step="5">
  <span class="v-pct" id="volSfxPct">90%</span>
</div>
<button id="volMuteBtn" type="button">SUARA AKTIF — KLIK MUTE</button>`;
document.body.append(volPop);

// ---------- Guild Panel ----------
const guildPanel = document.createElement("section");
guildPanel.id = "guildPanel";
guildPanel.className = "side-card";
guildPanel.hidden = true;
guildPanel.setAttribute("aria-label", "Guild");
guildPanel.innerHTML = `
<div class="g-head">
  <h3>${svgIcon("guild", 15)}GUILD SORA RUSH</h3>
  <button id="guildClose" class="card-close" type="button" aria-label="Tutup guild">${svgIcon("close", 15)}</button>
</div>
<div id="guildCurrent" hidden>
  <div class="g-badge-box" id="guildBadgeBox">
    <div class="g-badge-head">
      <span class="g-badge-name" id="guildCurName"></span>
      <span class="g-badge-code" id="guildCurCode"></span>
    </div>
    <ul class="g-members" id="guildMembers"></ul>
  </div>
  <div class="g-input-row">
    <button id="guildCopyBtn" class="g-btn alt" type="button">${svgIcon("copy", 13)}SALIN KODE</button>
    <button id="guildLeaveBtn" class="g-btn" type="button">KELUAR GUILD</button>
  </div>
</div>
<div id="guildSetup">
  <div style="font-size:11px;letter-spacing:.1em;color:#ffcb54;margin-bottom:3px">BUAT GUILD BARU</div>
  <div class="g-input-row">
    <input id="guildNameInput" maxlength="16" placeholder="NAMA GUILD" autocomplete="off">
  </div>
  <div class="g-colors" id="guildColorPick"></div>
  <button id="guildCreateBtn" class="g-btn" style="width:100%" type="button">BUAT GUILD</button>
  <div style="font-size:11px;letter-spacing:.1em;color:#ffcb54;margin:10px 0 3px">GABUNG PAKAI KODE GUILD</div>
  <div class="g-input-row">
    <input id="guildJoinInput" maxlength="6" placeholder="KODE (MIS. G4K9M)" autocomplete="off">
    <button id="guildJoinBtn" class="g-btn ok" type="button">GABUNG</button>
  </div>
</div>
<div class="g-msg" id="guildMsg"></div>`;
document.body.append(guildPanel);

// ---------- Trade Panel & Incoming Popup ----------
const tradePanel = document.createElement("section");
tradePanel.id = "tradePanel";
tradePanel.className = "side-card";
tradePanel.hidden = true;
tradePanel.setAttribute("aria-label", "Trade antar pemain");
tradePanel.innerHTML = `
<div class="g-head">
  <h3>${svgIcon("trade", 15)}TRADE TEMAN</h3>
  <span class="head-coin" id="tradeCoins">${svgIcon("coin", 14)}<span>0</span></span>
  <button id="tradeClose" class="card-close" type="button" aria-label="Tutup trade">${svgIcon("close", 15)}</button>
</div>
<div id="tradeEmpty" style="font-size:13px;color:#b8c7e6;padding:8px 0">Masuk room mabar bareng teman dulu untuk trade koin / skin!</div>
<div id="tradeForm" hidden>
  <div style="font-size:11px;letter-spacing:.1em;color:#ffcb54;margin-bottom:3px">PILIH TEMAN ONLINE</div>
  <div class="g-input-row"><select id="tradePeerSel"></select></div>
  <div style="font-size:11px;letter-spacing:.1em;color:#ffcb54;margin:6px 0 3px">TAWARKAN KOIN / SKIN MILIKMU</div>
  <div class="g-input-row">
    <input id="tradeCoinInput" type="number" min="0" max="99999" value="25" placeholder="Koin ditawarkan">
    <select id="tradeSkinSel"></select>
  </div>
  <div style="font-size:11px;letter-spacing:.1em;color:#ffcb54;margin:6px 0 3px">MINTA KOIN BALIK (OPSIONAL)</div>
  <div class="g-input-row">
    <input id="tradeWantCoins" type="number" min="0" max="99999" value="0" placeholder="0 (hadiah)">
  </div>
  <button id="tradeSendBtn" class="g-btn ok" style="width:100%;margin-top:4px" type="button">KIRIM TAWARAN TRADE</button>
  <div class="g-msg" id="tradePendingInfo"></div>
</div>`;
document.body.append(tradePanel);

const tradePopup = document.createElement("div");
tradePopup.id = "tradeIncomingPopup";
tradePopup.hidden = true;
tradePopup.innerHTML = `
<h4>${svgIcon("trade", 15)}TAWARAN TRADE MASUK!</h4>
<p id="tradePopText"></p>
<div class="row">
  <button id="tradeAcceptBtn" class="g-btn ok" type="button">TERIMA</button>
  <button id="tradeRejectBtn" class="g-btn" type="button">TOLAK</button>
</div>`;
document.body.append(tradePopup);

export function closeGarasi() {
  garasiPanel.hidden = true;
}
export function closeOtherMenuPanels(keep?: "garasi" | "daily" | "rank" | "mabar" | "vol" | "guild" | "trade") {
  if (keep !== "garasi") garasiPanel.hidden = true;
  if (keep !== "daily") dailyPanel.hidden = true;
  if (keep !== "rank") rankPanel.hidden = true;
  if (keep !== "vol") volPop.hidden = true;
  if (keep !== "guild") guildPanel.hidden = true;
  if (keep !== "trade") tradePanel.hidden = true;
  if (keep !== "mabar") hooks?.onGarasiOpen?.();
}

const bubble = document.createElement("div");
bubble.id = "emoteBubble";
document.body.append(bubble);
let bubbleTimer = 0;
export function showBubble(i: number) {
  const idx = Math.max(0, Math.min(EMOTES.length - 1, i | 0));
  bubble.innerHTML = emoteSvg(idx, 34) + `<span>${EMOTE_TEXT[idx]}</span>`;
  bubble.classList.add("show");
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove("show"), 1600) as unknown as number;
}

export function toast(text: string, emoteIdx?: number) {
  const d = document.createElement("div");
  d.className = "mp-toast";
  if (typeof emoteIdx === "number") {
    d.innerHTML = emoteSvg(emoteIdx, 20);
    const span = document.createElement("span");
    span.textContent = text;
    d.append(span);
  } else {
    d.textContent = text;
  }
  document.body.append(d);
  setTimeout(() => d.remove(), 2600);
}

// ---------- Garasi Coin Shop Logic ----------
let pendingBuy: { kind: "char" | "veh"; idx: number } | null = null;
let renderChars = () => {};
let renderVehs = () => {};

function renderBuyBar() {
  const bar = document.getElementById("garasiBuyBar")!;
  if (!pendingBuy) {
    bar.hidden = true;
    return;
  }
  const { kind, idx } = pendingBuy;
  const unlocked = kind === "char" ? isCharUnlocked(idx) : isVehUnlocked(idx);
  if (unlocked) {
    pendingBuy = null;
    bar.hidden = true;
    return;
  }
  const name = kind === "char" ? charSkins[idx].name : vehSkins[idx].name;
  const price = kind === "char" ? charPrice(idx) : vehPrice(idx);
  const have = getCoins();
  const enough = have >= price;
  bar.hidden = false;
  document.getElementById("buyTitle")!.textContent = `${name} — ${price} KOIN`;
  document.getElementById("buySub")!.textContent = enough
    ? `Koin kamu cukup (${have} koin)`
    : `Koin kurang ${price - have} lagi (balap / klaim hadiah!)`;
  const btn = document.getElementById("garasiBuyBtn") as HTMLButtonElement;
  btn.className = enough ? "" : "poor";
  btn.innerHTML = svgIcon("coin", 14) + `BELI ${price}`;
}

function swatches(
  elId: string,
  kind: "char" | "veh",
  skins: { name: string; css: string }[],
  get: () => number,
  set: (i: number) => void,
  nmId: string,
  iconFn: (i: number) => string,
) {
  const wrap = document.getElementById(elId)!;
  const render = () => {
    const keepScroll = wrap.scrollLeft;
    wrap.innerHTML = "";
    skins.forEach((sk, i) => {
      const unlocked = kind === "char" ? isCharUnlocked(i) : isVehUnlocked(i);
      const price = kind === "char" ? charPrice(i) : vehPrice(i);
      const b = document.createElement("button");
      b.type = "button";
      b.style.background = sk.css;
      b.style.color = swatchInk(sk.css);
      b.innerHTML =
        iconFn(i) + (unlocked ? "" : `<span class="lk">${svgIcon("lock", 11)}</span>`);
      b.title = unlocked ? sk.name : `${sk.name} (${price} koin)`;
      b.setAttribute("aria-label", b.title);
      b.dataset.unlocked = unlocked ? "1" : "0";
      if (!unlocked) b.classList.add("locked");
      if (i === get()) b.classList.add("on");
      b.onclick = () => {
        R.audio();
        if (unlocked) {
          pendingBuy = null;
          set(i);
          render();
          renderBuyBar();
          hooks?.onSkin();
          cue("click");
        } else {
          pendingBuy = { kind, idx: i };
          document.getElementById(nmId)!.textContent = `${sk.name} (${price} KOIN)`;
          renderBuyBar();
          cue("click");
        }
      };
      wrap.append(b);
    });
    wrap.scrollLeft = keepScroll;
    if (!pendingBuy || pendingBuy.kind !== kind) {
      document.getElementById(nmId)!.textContent = skins[get()].name;
    }
  };
  render();
  return render;
}

// ---------- Daily Reward UI ----------
function renderDaily() {
  const st = getDailyStatus();
  const dot = document.getElementById("dailyDot");
  if (dot) dot.hidden = !st.canClaim;
  document.getElementById("dailyStreak")!.textContent = `STREAK ${st.streak}/7 HARI`;
  const grid = document.getElementById("dailyGrid")!;
  grid.innerHTML = DAILY_REWARDS.map((val, i) => {
    const dayNum = i + 1;
    const isDone = st.claimedToday ? dayNum <= st.streak : dayNum <= st.streak;
    const isToday = st.canClaim && i === st.nextDayIndex;
    const cls = [
      "d-card",
      dayNum === 7 ? "day7" : "",
      isDone ? "done" : "",
      isToday ? "today" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      `<div class="${cls}"><div class="d-day">HARI ${dayNum}${dayNum === 7 ? " ★" : ""}</div>` +
      `<div class="d-val">${isDone ? svgIcon("check", 14) : svgIcon("coin", 14)}+${val}</div></div>`
    );
  }).join("");
  const claimBtn = document.getElementById("dailyClaimBtn") as HTMLButtonElement;
  claimBtn.disabled = !st.canClaim;
  claimBtn.textContent = st.canClaim
    ? `KLAIM HARI ${st.nextDayIndex + 1} (+${st.todayReward} KOIN)`
    : "SUDAH KLAIM HARI INI • KEMBALI BESOK";
}

// ---------- Global Rank UI ----------
let rankSort: "points" | "time" = "points";
let rankCourse: number | "all" = "all";

const fmtTime = (n: number) => {
  if (!n || !Number.isFinite(n)) return "--:--";
  const u = Math.round(n * 100);
  return Math.floor(u / 6000) + ":" + ((u % 6000) / 100).toFixed(2).padStart(5, "0");
};

export async function refreshRankPanel() {
  const listEl = document.getElementById("rankList")!;
  const srcEl = document.getElementById("rankSrc")!;
  const mineEl = document.getElementById("rankMine")!;
  srcEl.textContent = "Memuat rank global…";
  const res = await fetchLeaderboard(rankSort, rankCourse);
  const myPid = getPlayerId();
  if (!res.entries.length) {
    listEl.innerHTML = `<li style="grid-template-columns:1fr;text-align:center;color:#b8c7e6;padding:12px">Belum ada skor. Selesaikan balapan solo atau mabar!</li>`;
  } else {
    listEl.innerHTML = res.entries
      .slice(0, 20)
      .map((e, i) => {
        const isMe = e.id === myPid;
        return (
          `<li class="${isMe ? "me" : ""}">` +
          `<span class="rk-no">#${i + 1}</span>` +
          `<span class="rk-nm">${esc(e.name)}${isMe ? " ★" : ""}</span>` +
          `<span class="rk-pts">${e.points}P</span>` +
          `<span class="rk-tm">${fmtTime(e.bestTime)}</span></li>`
        );
      })
      .join("");
  }
  const myIdx = res.entries.findIndex((e) => e.id === myPid);
  srcEl.textContent = res.online ? "GLOBAL ONLINE (SERVER)" : "CACHE LOKAL (OFFLINE)";
  mineEl.textContent = myIdx >= 0 ? `POSISIMU: #${myIdx + 1}` : "";
}

function renderRankCourseTabs() {
  const wrap = document.getElementById("rankCourses")!;
  const items: { val: number | "all"; label: string }[] = [
    { val: "all", label: "SEMUA MAP" },
    ...courseNames.map((n, i) => ({ val: i, label: n.split(" ")[0].toUpperCase() })),
  ];
  wrap.innerHTML = items
    .map(
      (it) =>
        `<button type="button" data-rc="${it.val}" class="${rankCourse === it.val ? "on" : ""}">${it.label}</button>`,
    )
    .join("");
  wrap.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
    b.onclick = () => {
      rankCourse = b.dataset.rc === "all" ? "all" : Number(b.dataset.rc);
      renderRankCourseTabs();
      void refreshRankPanel();
    };
  });
}

// ---------- Volume Popover Sync ----------
export function syncVolumeUi() {
  const lv = getAudioLevels();
  const mSlider = document.getElementById("volMusic") as HTMLInputElement;
  const sSlider = document.getElementById("volSfx") as HTMLInputElement;
  const mPct = document.getElementById("volMusicPct")!;
  const sPct = document.getElementById("volSfxPct")!;
  const muteBtn = document.getElementById("volMuteBtn")!;
  const trackEl = document.getElementById("volTrack")!;
  mSlider.value = String(Math.round(lv.music * 100));
  sSlider.value = String(Math.round(lv.sfx * 100));
  mPct.textContent = `${Math.round(lv.music * 100)}%`;
  sPct.textContent = `${Math.round(lv.sfx * 100)}%`;
  muteBtn.classList.toggle("muted", !R.sound);
  muteBtn.textContent = R.sound ? "SUARA AKTIF — KLIK MUTE" : "SUARA MATI — KLIK UNMUTE";
  trackEl.textContent = "LAGU: " + currentTrackTitle();
}

export function syncWalletUi() {
  const c = getCoins();
  const wv = document.getElementById("walletVal");
  if (wv) wv.textContent = String(c);
  const gc = document.querySelector("#garasiCoins span");
  if (gc) gc.textContent = String(c);
  const dc = document.querySelector("#dailyCoins span");
  if (dc) dc.textContent = String(c);
  const tc = document.querySelector("#tradeCoins span");
  if (tc) tc.textContent = String(c);
  renderBuyBar();
  renderDaily();
}

// ---------- Guild UI Logic ----------
let selectedGuildColor: string = GUILD_COLORS[0].hex;
function renderGuildPanel() {
  const g = getMyGuild();
  const cur = document.getElementById("guildCurrent")!;
  const setup = document.getElementById("guildSetup")!;
  cur.hidden = !g;
  setup.hidden = !!g;
  if (g) {
    const box = document.getElementById("guildBadgeBox")!;
    box.style.borderColor = g.color;
    const nm = document.getElementById("guildCurName")!;
    nm.textContent = g.name;
    nm.style.color = g.color;
    document.getElementById("guildCurCode")!.textContent = "KODE: " + g.code;
    document.getElementById("guildMembers")!.innerHTML = g.members
      .map((m) => `<li>★ ${esc(m.name)}</li>`)
      .join("");
  }
}

export function openGuildPanel() {
  closeOtherMenuPanels("guild");
  guildPanel.hidden = false;
  document.getElementById("guildMsg")!.textContent = "";
  renderGuildPanel();
}

// ---------- Trade UI Logic ----------
function describeSkin(kind: "" | "char" | "veh", id: number) {
  if (kind === "char") return `Skin Karakter ${charSkins[id]?.name || "#" + id}`;
  if (kind === "veh") return `Kendaraan ${vehSkins[id]?.name || "#" + id}`;
  return "";
}

export function refreshTradeUi() {
  const peers = hooks?.getOnlinePeers?.() || [];
  const pending = hooks?.getPendingTrades?.() || { incoming: null, outgoing: null };

  // Incoming popup
  if (pending.incoming) {
    const tr = pending.incoming;
    tradePopup.hidden = false;
    const giveParts: string[] = [];
    if (tr.coins > 0) giveParts.push(`${tr.coins} KOIN`);
    if (tr.skinKind) giveParts.push(describeSkin(tr.skinKind, tr.skinId));
    const askTxt = tr.wantCoins > 0 ? ` (minta ${tr.wantCoins} koin balik)` : " (hadiah gratis)";
    document.getElementById("tradePopText")!.textContent =
      `${tr.fromName} menawarkan: ${giveParts.join(" + ")}${askTxt}`;
  } else {
    tradePopup.hidden = true;
  }

  // Trade form inside panel
  const empty = document.getElementById("tradeEmpty")!;
  const form = document.getElementById("tradeForm")!;
  if (!peers.length) {
    empty.hidden = false;
    form.hidden = true;
    return;
  }
  empty.hidden = true;
  form.hidden = false;
  const sel = document.getElementById("tradePeerSel") as HTMLSelectElement;
  const prevPeer = sel.value;
  sel.innerHTML = peers
    .map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)
    .join("");
  if (peers.some((p) => p.id === prevPeer)) sel.value = prevPeer;

  const skinSel = document.getElementById("tradeSkinSel") as HTMLSelectElement;
  const prevSkin = skinSel.value;
  const un = getUnlockedSkins();
  const opts = ['<option value="">Tanpa Skin</option>'];
  for (const ci of un.char) {
    if (charPrice(ci) > 0) opts.push(`<option value="char:${ci}">KAR: ${esc(charSkins[ci].name)}</option>`);
  }
  for (const vi of un.veh) {
    if (vehPrice(vi) > 0) opts.push(`<option value="veh:${vi}">KEND: ${esc(vehSkins[vi].name)}</option>`);
  }
  skinSel.innerHTML = opts.join("");
  if (prevSkin && skinSel.querySelector(`option[value="${prevSkin}"]`)) skinSel.value = prevSkin;

  const pInfo = document.getElementById("tradePendingInfo")!;
  pInfo.textContent = pending.outgoing
    ? `Menunggu jawaban ${pending.outgoing.toName}…`
    : "";
}

export function openTradePanel() {
  closeOtherMenuPanels("trade");
  tradePanel.hidden = false;
  syncWalletUi();
  refreshTradeUi();
}

// Semua bar emot, swatch & filter bisa digeser: sentuh (pan-x), roda mouse, seret mouse.
export function makeScrollable(el: HTMLElement) {
  el.addEventListener(
    "wheel",
    (e) => {
      const mult = e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? el.clientWidth : 1;
      const dx = e.deltaX * mult;
      const dy = e.deltaY * mult;
      if (Math.abs(dy) >= Math.abs(dx) && dy !== 0) {
        el.scrollLeft += dy;
        e.preventDefault();
      } else if (dx !== 0) {
        el.scrollLeft += dx;
        e.preventDefault();
      }
    },
    { passive: false },
  );
  let down = false,
    startX = 0,
    startScroll = 0,
    moved = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    down = true;
    moved = false;
    startX = e.clientX;
    startScroll = el.scrollLeft;
  });
  window.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    el.scrollLeft = startScroll - dx;
  });
  const endDrag = () => {
    down = false;
  };
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  el.addEventListener(
    "click",
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    },
    true,
  );
}

export function initExtras(h: Hooks) {
  hooks = h;

  document.getElementById("garasiBtn")!.onclick = () => {
    R.audio();
    const opening = garasiPanel.hidden;
    if (opening) closeOtherMenuPanels("garasi");
    garasiPanel.hidden = !opening;
    if (opening) {
      pendingBuy = null;
      renderChars();
      renderVehs();
      renderBuyBar();
      syncWalletUi();
    }
    cue("click");
  };
  document.getElementById("garasiClose")!.onclick = () => {
    garasiPanel.hidden = true;
  };

  document.getElementById("dailyBtn")!.onclick = () => {
    R.audio();
    const opening = dailyPanel.hidden;
    if (opening) closeOtherMenuPanels("daily");
    dailyPanel.hidden = !opening;
    if (opening) {
      syncWalletUi();
      renderDaily();
    }
    cue("click");
  };
  document.getElementById("dailyClose")!.onclick = () => {
    dailyPanel.hidden = true;
  };
  document.getElementById("dailyClaimBtn")!.onclick = () => {
    R.audio();
    const res = claimDailyReward();
    if (res.ok) {
      cue("daily");
      toast(`HADIAH HARI ${res.day}: +${res.reward} KOIN!`);
      syncWalletUi();
      renderChars();
      renderVehs();
    }
  };

  document.getElementById("rankBtn")!.onclick = () => {
    R.audio();
    const opening = rankPanel.hidden;
    if (opening) closeOtherMenuPanels("rank");
    rankPanel.hidden = !opening;
    if (opening) {
      (document.getElementById("rankNameInput") as HTMLInputElement).value = getPlayerName();
      renderRankCourseTabs();
      void refreshRankPanel();
    }
    cue("click");
  };
  document.getElementById("rankClose")!.onclick = () => {
    rankPanel.hidden = true;
  };
  document.getElementById("rankRefresh")!.onclick = () => {
    R.audio();
    cue("click");
    void refreshRankPanel();
  };
  document.getElementById("rankNameSave")!.onclick = () => {
    const inp = document.getElementById("rankNameInput") as HTMLInputElement;
    const saved = setPlayerName(inp.value);
    inp.value = saved;
    toast("Nama disimpan: " + saved);
  };
  document.querySelectorAll<HTMLButtonElement>("#rankTabs button").forEach((b) => {
    b.onclick = () => {
      rankSort = b.dataset.rsort === "time" ? "time" : "points";
      document
        .querySelectorAll<HTMLButtonElement>("#rankTabs button")
        .forEach((x) => x.classList.toggle("on", x === b));
      void refreshRankPanel();
    };
  });

  // Volume popover wiring
  const volBtn = document.getElementById("volBtn");
  if (volBtn) {
    volBtn.onclick = () => {
      R.audio();
      const opening = volPop.hidden;
      if (opening && R.state === "menu") closeOtherMenuPanels("vol");
      volPop.hidden = !opening;
      if (opening) syncVolumeUi();
      cue("click");
    };
  }
  document.getElementById("volClose")!.onclick = () => {
    volPop.hidden = true;
  };
  const volMusic = document.getElementById("volMusic") as HTMLInputElement;
  const volSfx = document.getElementById("volSfx") as HTMLInputElement;
  volMusic.oninput = () => {
    R.audio();
    const v = Number(volMusic.value) / 100;
    setMusicVolume(v);
    document.getElementById("volMusicPct")!.textContent = `${volMusic.value}%`;
  };
  volSfx.oninput = () => {
    R.audio();
    const v = Number(volSfx.value) / 100;
    setSfxVolume(v);
    document.getElementById("volSfxPct")!.textContent = `${volSfx.value}%`;
  };
  document.getElementById("volMuteBtn")!.onclick = () => {
    R.audio();
    hooks?.onToggleSound?.();
    syncVolumeUi();
  };

  // Buy button inside Garasi
  document.getElementById("garasiBuyBtn")!.onclick = () => {
    if (!pendingBuy) return;
    R.audio();
    const { kind, idx } = pendingBuy;
    const res = kind === "char" ? unlockChar(idx) : unlockVeh(idx);
    if (res.ok) {
      const name = kind === "char" ? charSkins[idx].name : vehSkins[idx].name;
      if (kind === "char") setMySkin(idx, mySkin.veh);
      else setMySkin(mySkin.char, idx);
      pendingBuy = null;
      renderChars();
      renderVehs();
      renderBuyBar();
      syncWalletUi();
      hooks?.onSkin();
      cue("buy");
      toast(`TERBUKA: ${name}!`);
    } else {
      cue("bump");
      toast(`Koin kurang ${res.need ?? 0} lagi!`);
    }
  };

  renderChars = swatches(
    "swChar",
    "char",
    charSkins,
    () => mySkin.char,
    (i) => setMySkin(i, mySkin.veh),
    "nmChar",
    charIconSvg,
  );
  renderVehs = swatches(
    "swVeh",
    "veh",
    vehSkins,
    () => mySkin.veh,
    (i) => setMySkin(mySkin.char, i),
    "nmVeh",
    vehIconSvg,
  );

  const em = document.getElementById("emMenu")!;
  makeScrollable(em);
  makeScrollable(document.getElementById("swChar")!);
  makeScrollable(document.getElementById("swVeh")!);
  makeScrollable(document.getElementById("rankCourses")!);
  EMOTES.forEach((_e, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = emoteSvg(i, 22);
    b.title = EMOTE_TEXT[i];
    b.setAttribute("aria-label", "Emot " + EMOTE_TEXT[i]);
    b.onclick = () => {
      showBubble(i);
      hooks.onEmote(i);
    };
    em.append(b);
  });

  onProgressChange(() => {
    syncWalletUi();
    renderChars();
    renderVehs();
  });

  // Guild panel wiring
  const gColors = document.getElementById("guildColorPick")!;
  gColors.innerHTML = GUILD_COLORS.map(
    (c, idx) =>
      `<button type="button" data-gcol="${c.hex}" style="background:${c.hex}" title="${c.label}" class="${idx === 0 ? "on" : ""}"></button>`,
  ).join("");
  gColors.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
    b.onclick = () => {
      selectedGuildColor = b.dataset.gcol!;
      gColors.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    };
  });
  document.getElementById("guildBtn")!.onclick = () => {
    R.audio();
    const opening = guildPanel.hidden;
    if (opening) openGuildPanel();
    else guildPanel.hidden = true;
    cue("click");
  };
  document.getElementById("guildClose")!.onclick = () => {
    guildPanel.hidden = true;
  };
  document.getElementById("guildCreateBtn")!.onclick = async () => {
    R.audio();
    const inp = document.getElementById("guildNameInput") as HTMLInputElement;
    const msgEl = document.getElementById("guildMsg")!;
    msgEl.textContent = "Membuat guild…";
    const res = await createGuild(inp.value, selectedGuildColor);
    if (res.ok && res.guild) {
      msgEl.textContent = `Guild ${res.guild.name} dibuat! Kode: ${res.guild.code}`;
      toast(`GUILD DIBUAT: ${res.guild.name} (${res.guild.code})`);
      renderGuildPanel();
      hooks?.onGuildUpdate?.();
      cue("buy");
    } else {
      msgEl.textContent = res.msg || "Gagal membuat guild";
      cue("bump");
    }
  };
  document.getElementById("guildJoinBtn")!.onclick = async () => {
    R.audio();
    const inp = document.getElementById("guildJoinInput") as HTMLInputElement;
    const msgEl = document.getElementById("guildMsg")!;
    msgEl.textContent = "Mencari guild…";
    const res = await joinGuild(inp.value);
    if (res.ok && res.guild) {
      msgEl.textContent = `Berhasil gabung ${res.guild.name}!`;
      toast(`GABUNG GUILD: ${res.guild.name}!`);
      renderGuildPanel();
      hooks?.onGuildUpdate?.();
      cue("pickup");
    } else {
      msgEl.textContent = res.msg || "Kode guild tidak ditemukan";
      cue("bump");
    }
  };
  document.getElementById("guildCopyBtn")!.onclick = async () => {
    const g = getMyGuild();
    if (!g) return;
    try {
      await navigator.clipboard.writeText(g.code);
      toast("Kode guild disalin: " + g.code);
    } catch {
      toast("Kode guild: " + g.code);
    }
  };
  document.getElementById("guildLeaveBtn")!.onclick = async () => {
    R.audio();
    await leaveGuild();
    renderGuildPanel();
    hooks?.onGuildUpdate?.();
    toast("Keluar dari guild.");
  };
  onGuildChange(() => {
    renderGuildPanel();
    hooks?.onGuildUpdate?.();
  });

  // Trade panel wiring
  document.getElementById("tradeClose")!.onclick = () => {
    tradePanel.hidden = true;
  };
  document.getElementById("tradeSendBtn")!.onclick = () => {
    R.audio();
    const to = (document.getElementById("tradePeerSel") as HTMLSelectElement).value;
    const coins = Math.max(0, Math.floor(Number((document.getElementById("tradeCoinInput") as HTMLInputElement).value) || 0));
    const wantCoins = Math.max(0, Math.floor(Number((document.getElementById("tradeWantCoins") as HTMLInputElement).value) || 0));
    const skinRaw = (document.getElementById("tradeSkinSel") as HTMLSelectElement).value;
    let skinKind: "" | "char" | "veh" = "";
    let skinId = -1;
    if (skinRaw.includes(":")) {
      const [k, idStr] = skinRaw.split(":");
      if (k === "char" || k === "veh") {
        skinKind = k;
        skinId = Number(idStr) | 0;
      }
    }
    hooks?.onSendTrade?.({ to, coins, skinKind, skinId, wantCoins });
  };
  document.getElementById("tradeAcceptBtn")!.onclick = () => {
    const inc = hooks?.getPendingTrades?.().incoming;
    if (inc) hooks?.onRespondTrade?.(inc.id, true);
  };
  document.getElementById("tradeRejectBtn")!.onclick = () => {
    const inc = hooks?.getPendingTrades?.().incoming;
    if (inc) hooks?.onRespondTrade?.(inc.id, false);
  };
  window.addEventListener("sora:openTrade", () => openTradePanel());

  syncWalletUi();
  syncVolumeUi();
}

export function openRankPanel() {
  closeOtherMenuPanels("rank");
  rankPanel.hidden = false;
  (document.getElementById("rankNameInput") as HTMLInputElement).value = getPlayerName();
  renderRankCourseTabs();
  void refreshRankPanel();
}

export function extrasTick() {
  const menu = R.state === "menu";
  const social = R.state === "social";
  menuTools.hidden = !menu;
  if (!menu) {
    garasiPanel.hidden = true;
    dailyPanel.hidden = true;
    if (!social) {
      rankPanel.hidden = true;
      guildPanel.hidden = true;
      tradePanel.hidden = true;
    }
  }
}
