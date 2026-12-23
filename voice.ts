// Voice Push-To-Talk (PTT) WebRTC peer-to-peer via signaling WebSocket DO yang sudah ada.
// Mute default; izin mikrofon hanya diminta saat tombol MIC pertama kali ditekan;
// track langsung dimatikan saat tombol dilepas atau keluar room/pulau.

type VoiceHooks = {
  isMabarActive: () => boolean;
  getPeerIds: () => string[];
  sendRtc: (to: string, kind: "offer" | "answer" | "ice", data: unknown) => void;
  sendVoiceSpeaking: (speaking: boolean) => void;
  onStatusChange: () => void;
  notify: (msg: string) => void;
};

let hooks: VoiceHooks | null = null;
let localStream: MediaStream | null = null;
let talking = false;
let micDenied = false;
const pcs = new Map<string, RTCPeerConnection>();
const remoteAudios = new Map<string, HTMLAudioElement>();
const speakingPeers = new Set<string>();

const RTC_CFG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export function initVoice(h: VoiceHooks) {
  hooks = h;
}

export function isLocalTalking() {
  return talking;
}

export function isPeerSpeaking(id: string) {
  return speakingPeers.has(id);
}

export function setRemotePeerSpeaking(id: string, on: boolean) {
  if (on) speakingPeers.add(id);
  else speakingPeers.delete(id);
  hooks?.onStatusChange();
}

export function syncVoicePeerSet(activeIds: string[]) {
  const keep = new Set(activeIds);
  for (const id of [...pcs.keys()]) {
    if (!keep.has(id)) closePeer(id);
  }
  for (const id of [...speakingPeers]) {
    if (!keep.has(id)) speakingPeers.delete(id);
  }
}

function closePeer(peerId: string) {
  const pc = pcs.get(peerId);
  if (pc) {
    try {
      pc.close();
    } catch {}
    pcs.delete(peerId);
  }
  const aud = remoteAudios.get(peerId);
  if (aud) {
    aud.srcObject = null;
    aud.remove();
    remoteAudios.delete(peerId);
  }
  speakingPeers.delete(peerId);
}

function ensurePeerConnection(peerId: string): RTCPeerConnection | null {
  if (typeof RTCPeerConnection === "undefined") return null;
  let pc = pcs.get(peerId);
  if (pc) return pc;
  pc = new RTCPeerConnection(RTC_CFG);
  pcs.set(peerId, pc);
  pc.onicecandidate = (e) => {
    if (e.candidate) {
      hooks?.sendRtc(peerId, "ice", e.candidate.toJSON());
    }
  };
  pc.ontrack = (e) => {
    let aud = remoteAudios.get(peerId);
    if (!aud) {
      aud = document.createElement("audio");
      aud.autoplay = true;
      aud.setAttribute("playsinline", "true");
      aud.style.display = "none";
      document.body.append(aud);
      remoteAudios.set(peerId, aud);
    }
    const stream = e.streams[0] || new MediaStream([e.track]);
    aud.srcObject = stream;
    void aud.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    if (pc && (pc.connectionState === "failed" || pc.connectionState === "closed")) {
      closePeer(peerId);
    }
  };
  if (localStream) {
    for (const track of localStream.getAudioTracks()) {
      pc.addTrack(track, localStream);
    }
  }
  return pc;
}

async function ensureMicStream(): Promise<MediaStream | null> {
  if (localStream && localStream.getAudioTracks().some((t) => t.readyState === "live")) {
    return localStream;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    hooks?.notify("Browser tidak mendukung mikrofon WebRTC");
    return null;
  }
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    micDenied = false;
    // Mute default sampai tombol benar-benar ditahan
    for (const tr of localStream.getAudioTracks()) tr.enabled = false;
    return localStream;
  } catch {
    micDenied = true;
    hooks?.notify("Izin mikrofon ditolak / tidak tersedia di perangkat ini");
    return null;
  }
}

export async function startPushToTalk(): Promise<boolean> {
  if (!hooks?.isMabarActive()) {
    hooks?.notify("Voice aktif saat mabar di dalam room!");
    return false;
  }
  if (talking) return true;
  const stream = await ensureMicStream();
  if (!stream) return false;
  talking = true;
  for (const tr of stream.getAudioTracks()) tr.enabled = true;
  hooks.sendVoiceSpeaking(true);
  hooks.onStatusChange();

  // Mulai koneksi WebRTC offer ke semua teman di room jika belum terhubung
  const peerIds = hooks.getPeerIds();
  for (const pid of peerIds) {
    const pc = ensurePeerConnection(pid);
    if (!pc) continue;
    const senders = pc.getSenders();
    for (const tr of stream.getAudioTracks()) {
      if (!senders.some((s) => s.track === tr)) pc.addTrack(tr, stream);
    }
    if (pc.signalingState === "stable" && pc.connectionState !== "connected") {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        hooks.sendRtc(pid, "offer", pc.localDescription);
      } catch {}
    }
  }
  return true;
}

export function stopPushToTalk() {
  if (!talking && !localStream) return;
  talking = false;
  if (localStream) {
    for (const tr of localStream.getAudioTracks()) tr.enabled = false;
  }
  hooks?.sendVoiceSpeaking(false);
  hooks?.onStatusChange();
}

export async function handleVoiceRtcSignal(
  fromId: string,
  kind: "offer" | "answer" | "ice",
  data: any,
) {
  if (!fromId || !data) return;
  const pc = ensurePeerConnection(fromId);
  if (!pc) return;
  try {
    if (kind === "offer") {
      await pc.setRemoteDescription(new RTCSessionDescription(data));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      hooks?.sendRtc(fromId, "answer", pc.localDescription);
    } else if (kind === "answer") {
      if (pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription(new RTCSessionDescription(data));
      }
    } else if (kind === "ice") {
      await pc.addIceCandidate(new RTCIceCandidate(data));
    }
  } catch {}
}

export function shutdownVoice() {
  talking = false;
  if (localStream) {
    for (const tr of localStream.getAudioTracks()) {
      try {
        tr.stop();
      } catch {}
    }
    localStream = null;
  }
  for (const pid of [...pcs.keys()]) closePeer(pid);
  speakingPeers.clear();
  hooks?.onStatusChange();
}

export function isMicDenied() {
  return micDenied;
}
