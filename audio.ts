/**
 * Sora Rush / "Kaze no Uta"
 * All instrument samples are made here. Music uses the audio clock so that
 * rhythm and articulation survive a busy render thread on a phone.
 */
import * as R from "./race";
import { track, course } from "./courses";

const VOL_MUSIC_KEY = "soraVolMusic";
const VOL_SFX_KEY = "soraVolSfx";
let musicVol = 0.8;
let sfxVol = 0.9;
try {
  const vm = Number(localStorage.getItem(VOL_MUSIC_KEY));
  if (Number.isFinite(vm) && vm >= 0 && vm <= 1) musicVol = vm;
  const vs = Number(localStorage.getItem(VOL_SFX_KEY));
  if (Number.isFinite(vs) && vs >= 0 && vs <= 1) sfxVol = vs;
} catch {}

export function getAudioLevels() {
  return { music: musicVol, sfx: sfxVol, muted };
}
export function currentTrackTitle() {
  if (R.state === "social") return "SOCIAL ISLAND CHILL";
  if (R.gameMode === "boss" && R.state === "race") return "RYUJIN BOSS THEME";
  if (course === 4) return "FUJI MALAM NOCTURNE";
  if (course === 2) return "NEON KAZE SYNTH";
  return "KAZE NO UTA";
}

const tau = Math.PI * 2;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const clamp = (x: number) => Math.min(1, Math.max(x, 0));
const rate = 24000;
const rnd = () => Math.random() * 2 - 1;
const { sin, exp } = Math;

function buildBank(ctx: AudioContext) {
  function sample(length: number, fn: (s: number) => number) {
    const b = ctx.createBuffer(1, Math.ceil(length * rate), rate);
    const data = b.getChannelData(0);
    for (let j = 0; j < data.length; j++) {
      const t = j / rate;
      data[j] = fn(t) * Math.min(1, j / 18, (data.length - j) / 500);
    }
    return b;
  }
  // Integrate an exponential pitch envelope into phase in radians.
  const strike = (base: number, delta: number, decay: number, t: number) =>
    tau * (base * t + (delta * (1 - exp(-t * decay))) / decay);
  const koto = sample(1.7, (t) => {
    const a = strike(hz(62), 12, 72, t);
    return (
      exp(-3.9 * t) *
        (0.58 * sin(a) +
          0.28 * sin(2.003 * a) +
          0.21 * sin(3.008 * a) * exp(-4 * t) +
          0.21 * sin(5.03 * a) * exp(-9 * t) +
          0.1 * sin(7.085 * a) * exp(-12 * t)) +
      0.23 * rnd() * exp(-240 * t)
    );
  });
  const bell = sample(1.55, (t) => {
    const a = tau * hz(62) * t;
    return (
      exp(-3 * t) *
      (0.49 * sin(a) +
        0.21 * sin(a * 2.005) +
        exp(-5 * t) * (0.17 * sin(a * 3.79) + 0.1 * sin(a * 5.25)))
    );
  });
  const flute = sample(2, (t) => {
    const a =
      strike(hz(62), -19, 34, t) + 0.25 * sin(tau * 5.3 * t) * clamp(t * 5);
    return (
      clamp(t * 40) *
        (0.58 * sin(a) +
          0.15 * sin(2 * a) +
          0.054 * sin(3 * a) +
          0.018 * rnd()) +
      0.063 * exp(-48 * t) * rnd()
    );
  });
  const bass = sample(1.3, (t) => {
    const a = strike(hz(38), 16, 95, t);
    return (
      exp(-3.5 * t) *
      (0.62 * sin(a) +
        0.3 * sin(2 * a) +
        0.21 * sin(3 * a) * exp(-8 * t) +
        0.06 * sin(4 * a))
    );
  });
  const strings = sample(3.4, (t) => {
    const a = tau * hz(50) * t;
    return (
      clamp(t * 6) *
      (0.25 * sin(a) +
        0.25 * sin(a * 1.006) +
        0.18 * sin(a * 1.995) +
        0.12 * sin(a * 3.002))
    );
  });
  const taiko = sample(1, (t) => {
    const a = strike(84, 84, 38, t);
    return (
      0.6 * sin(a) * exp(-6 * t) +
      0.36 * sin(1.63 * a) * exp(-9 * t) +
      0.24 * sin(a * 2.13) * exp(-12 * t) +
      0.42 * rnd() * exp(-117 * t)
    );
  });
  const kick = sample(
    0.42,
    (t) =>
      0.91 * exp(-11 * t) * sin(strike(52, 195, 53, t)) +
      0.3 * rnd() * exp(-250 * t),
  );
  const snare = sample(
    0.28,
    (t) =>
      0.51 * exp(-27 * t) * sin(strike(198, 95, 64, t)) +
      0.64 * rnd() * (exp(-19 * t) + 0.46 * exp(-180 * Math.abs(t - 0.027))),
  );
  const stick = sample(
    0.12,
    (t) =>
      0.54 *
      exp(-58 * t) *
      (sin(tau * 678 * t) + 0.51 * sin(tau * 1224 * t) + 0.42 * rnd()),
  );
  let last = 0;
  const hat = sample(0.14, (t) => {
    const n = rnd();
    const h = (n - last) * 0.46;
    last = n;
    return h * exp(-34 * t);
  });
  const noise = sample(3, rnd);
  return {
    koto,
    bell,
    flute,
    bass,
    strings,
    taiko,
    kick,
    snare,
    stick,
    hat,
    noise,
  };
}
type Instrument = keyof ReturnType<typeof buildBank>;

// Root in the bass register, then three voicing notes.
const chords = [
  [38, 53, 57, 60],
  [34, 53, 57, 62],
  [29, 53, 57, 60],
  [36, 52, 55, 62],
  [38, 53, 57, 60],
  [34, 53, 57, 62],
  [31, 50, 53, 58],
  [33, 52, 57, 61],
];
// Each bar holds triples of sixteenth-note offset, MIDI pitch and duration.
const melody = [
  [0, 74, 3, 3, 69, 1, 4, 72, 2, 6, 74, 4, 11, 77, 1, 12, 76, 2, 14, 74, 2],
  [0, 72, 2, 2, 70, 2, 4, 69, 5, 10, 65, 2, 12, 67, 2, 14, 69, 2],
  [0, 72, 3, 3, 74, 1, 4, 77, 2, 6, 79, 3, 10, 77, 1, 11, 74, 1, 12, 72, 3],
  [0, 67, 4, 6, 64, 2, 8, 67, 2, 10, 72, 3, 14, 76, 2],
  [0, 77, 4, 6, 76, 2, 8, 74, 3, 11, 69, 1, 12, 72, 2, 14, 74, 2],
  [0, 70, 2, 2, 69, 2, 4, 65, 3, 8, 65, 2, 10, 69, 2, 12, 74, 4],
  [0, 67, 3, 4, 70, 2, 6, 74, 3, 10, 79, 2, 12, 77, 3],
  [0, 76, 3, 3, 74, 1, 4, 73, 3, 8, 69, 3, 12, 64, 1, 13, 67, 1, 14, 69, 2],
];

// Variasi melodi malam (Fuji Malam / Neon) dan Boss Naga (pentatonik Jepang dramatis).
const nightMelody = [
  [0, 69, 3, 4, 72, 2, 6, 74, 4, 10, 76, 2, 12, 79, 4],
  [0, 76, 2, 2, 74, 2, 4, 72, 4, 8, 69, 3, 12, 67, 4],
  [0, 69, 2, 2, 72, 2, 4, 76, 4, 8, 79, 2, 10, 81, 2, 12, 76, 4],
  [0, 74, 3, 4, 72, 2, 6, 69, 4, 12, 64, 4],
  [0, 79, 4, 4, 76, 2, 6, 74, 2, 8, 72, 4, 12, 74, 4],
  [0, 72, 2, 2, 69, 2, 4, 67, 4, 8, 69, 2, 10, 72, 2, 12, 74, 4],
  [0, 76, 3, 4, 79, 2, 6, 81, 4, 10, 79, 2, 12, 76, 4],
  [0, 74, 2, 2, 72, 2, 4, 69, 4, 8, 67, 2, 10, 69, 2, 12, 74, 4],
];
const bossMelody = [
  [0, 62, 2, 2, 62, 2, 4, 65, 2, 6, 69, 2, 8, 68, 2, 10, 65, 2, 12, 62, 4],
  [0, 62, 2, 2, 69, 2, 4, 74, 2, 6, 73, 2, 8, 74, 2, 10, 69, 2, 12, 65, 4],
  [0, 67, 2, 2, 67, 2, 4, 70, 2, 6, 74, 2, 8, 73, 2, 10, 70, 2, 12, 67, 4],
  [0, 69, 2, 2, 72, 2, 4, 74, 2, 6, 77, 2, 8, 76, 4, 12, 73, 4],
  [0, 74, 2, 2, 74, 2, 4, 77, 2, 6, 81, 2, 8, 80, 2, 10, 77, 2, 12, 74, 4],
  [0, 70, 2, 2, 70, 2, 4, 74, 2, 6, 72, 2, 8, 69, 4, 12, 65, 4],
  [0, 67, 2, 2, 70, 2, 4, 74, 2, 6, 77, 2, 8, 79, 4, 12, 76, 4],
  [0, 81, 2, 2, 79, 2, 4, 77, 2, 6, 76, 2, 8, 74, 2, 10, 73, 2, 12, 69, 4],
];

class Soundtrack {
  private bank;
  private master;
  private band;
  private music;
  private fx;
  private atmosphere;
  private echo;
  private wind;
  private gust;
  private spray;
  private skid;
  private jet;
  private nextBeat = 0;
  private pulse = 0;
  private section = "";
  private lap = 0;
  private nextWing = 0;
  private nextWater = 0;
  private lastRank = 6;
  private muted = false;
  private lastCue = new Map<string, number>();
  private voices = new Set<AudioBufferSourceNode>();
  private targets = new WeakMap<AudioParam, number>();
  private interval: number | undefined;
  constructor(private ctx: AudioContext) {
    this.bank = buildBank(ctx);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 12;
    limiter.ratio.value = 7;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    this.master = ctx.createGain();
    this.master.gain.value = 0.84;
    limiter.connect(this.master).connect(ctx.destination);
    this.fx = ctx.createGain();
    this.fx.gain.value = sfxVol;
    this.atmosphere = ctx.createGain();
    this.atmosphere.gain.value = sfxVol;
    this.band = ctx.createGain();
    this.band.gain.value = musicVol * 0.52;
    this.music = ctx.createBiquadFilter();
    this.music.type = "lowpass";
    this.music.frequency.value = 12000;
    this.music.Q.value = 0.15;
    this.band.connect(this.music).connect(limiter);
    this.fx.connect(limiter);
    this.atmosphere.connect(limiter);

    // Low-passed stereo reflections, louder in the tunnel.
    this.echo = ctx.createGain();
    this.echo.gain.value = 0.18;
    this.music.connect(this.echo);
    this.fx.connect(this.echo);
    this.atmosphere.connect(this.echo);
    for (const side of [-1, 1]) {
      const delay = ctx.createDelay(),
        cut = ctx.createBiquadFilter(),
        feedback = ctx.createGain(),
        pan = ctx.createStereoPanner();
      delay.delayTime.value = side < 0 ? 0.145 : 0.291;
      cut.frequency.value = 3000;
      feedback.gain.value = 0.22;
      pan.pan.value = side * 0.82;
      this.echo.connect(delay).connect(cut).connect(pan).connect(limiter);
      cut.connect(feedback).connect(delay);
    }
    this.wind = this.stream("lowpass", 0.8);
    this.gust = this.stream("bandpass", 1.3);
    this.spray = this.stream("highpass", 0.55);
    this.skid = this.stream("bandpass", 2.4);
    this.jet = this.stream("bandpass", 1.75);
    document.addEventListener("visibilitychange", () => {
      this.syncPower();
      if (!document.hidden) this.update(0);
    });
  }

  private target(param: AudioParam, value: number, glide = 0.05) {
    if (this.targets.get(param) === value) return;
    this.targets.set(param, value);
    param.setTargetAtTime(value, this.ctx.currentTime, glide);
  }

  private startVoice(node: AudioBufferSourceNode, at: number, offset = 0) {
    this.voices.add(node);
    node.onended = () => this.voices.delete(node);
    node.start(at, offset);
  }

  private syncPower() {
    if (document.hidden || this.muted) {
      this.master.gain.value = 0;
      // Discard scheduled hits. Resuming the clock must not replay old cues.
      for (const voice of this.voices) voice.stop();
      this.voices.clear();
      this.lastCue.clear();
      this.nextBeat = this.ctx.currentTime;
      if (this.ctx.state === "running") void this.ctx.suspend().catch(() => {});
      this.stopClock();
    } else {
      this.master.gain.value = 0.84;
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    }
  }
  mute(muted: boolean) {
    this.muted = muted;
    this.syncPower();
    if (!muted) this.cue("click");
  }
  applyLevels() {
    const bandBase =
      this.section === "race"
        ? 0.78
        : this.section === "menu" || this.section === "social"
          ? 0.52
          : 0;
    const atmoBase =
      this.section === "race" ||
      this.section === "menu" ||
      this.section === "social"
        ? 1
        : 0;
    this.target(this.band.gain, bandBase * musicVol, 0.04);
    this.target(this.fx.gain, sfxVol, 0.03);
    this.target(this.atmosphere.gain, atmoBase * sfxVol, 0.045);
  }
  resume() {
    if (!this.muted && this.ctx.state !== "running") this.syncPower();
  }

  // Reuse five looping noise layers. Changing their cutoff and balance
  // with speed and contact avoids a new audio graph on every frame.
  private stream(type: BiquadFilterType, q: number) {
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain(),
      panner = this.ctx.createStereoPanner();
    source.buffer = this.bank.noise;
    source.loop = true;
    source.playbackRate.value = 0.87 + Math.random() * 0.21;
    filter.type = type;
    filter.Q.value = q;
    gain.gain.value = 0;
    source
      .connect(filter)
      .connect(gain)
      .connect(panner)
      .connect(this.atmosphere);
    source.start(0, Math.random() * 2);
    return (frequency: number, volume: number, pan = 0) => {
      this.target(filter.frequency, frequency, 0.075);
      this.target(gain.gain, volume);
      this.target(panner.pan, pan, 0.09);
    };
  }

  // Pitch is relative to the generated sample. Each voice stops itself.
  private voice(
    instrument: Instrument,
    at: number,
    gain: number,
    pitch = 1,
    pan = 0,
    bus: AudioNode = this.fx,
    duration = 0,
    endPitch = pitch,
  ) {
    const ctx = this.ctx,
      b = ctx.createBufferSource(),
      g = ctx.createGain();
    b.buffer = this.bank[instrument];
    b.playbackRate.setValueAtTime(pitch, at);
    if (pitch !== endPitch)
      b.playbackRate.exponentialRampToValueAtTime(endPitch, at + duration);
    g.gain.setValueAtTime(gain, at);
    b.connect(g);
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(bus);
    } else g.connect(bus);
    this.startVoice(b, at);
    if (duration) {
      g.gain.setValueAtTime(gain, at + duration * 0.75);
      g.gain.linearRampToValueAtTime(0, at + duration);
      b.stop(at + duration + 0.01);
    }
  }
  private rush(
    at: number,
    start: number,
    end: number,
    duration: number,
    level: number,
    pan = 0,
  ) {
    const src = this.ctx.createBufferSource(),
      band = this.ctx.createBiquadFilter(),
      g = this.ctx.createGain(),
      p = this.ctx.createStereoPanner();
    src.buffer = this.bank.noise;
    band.type = "bandpass";
    band.Q.value = 0.86;
    band.frequency.setValueAtTime(start, at);
    band.frequency.exponentialRampToValueAtTime(end, at + duration);
    p.pan.value = pan;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + duration * 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    src.connect(band).connect(g).connect(p).connect(this.fx);
    this.startVoice(src, at, Math.random());
    src.stop(at + duration);
  }

  private score(at: number, index: number, step: number) {
    const bar = Math.floor(index / 16) % 8,
      beat = index % 16,
      [root, third, fifth, high] = chords[bar],
      phrase = Math.floor(index / 128) % 3;
    const play = (
      name: Instrument,
      gain: number,
      pitch = 1,
      pan = 0,
      length = 0,
    ) => this.voice(name, at, gain, pitch, pan, this.band, length * step);
    const note = (
      name: Instrument,
      n: number,
      gain: number,
      pan = 0,
      length = 0,
    ) =>
      play(
        name,
        gain,
        2 ** ((n - (name === "bass" ? 38 : name === "strings" ? 50 : 62)) / 12),
        pan,
        length,
      );
    const menu = this.section === "menu" || this.section === "social";
    const final = this.lap === 2;
    const isBoss = !menu && R.gameMode === "boss";
    const isNight = this.section !== "social" && (course === 4 || course === 2);
    if (!beat) {
      note("strings", third, isNight ? 0.14 : 0.17, -0.55, 16);
      note("strings", fifth, isNight ? 0.12 : 0.14, 0.48, 16);
      note("strings", high, 0.12, 0.17, 16);
    }
    if (menu) {
      if (beat % 4 === 0)
        note(
          isNight ? "bell" : "koto",
          [root + 12, fifth, high, third + 12][beat / 4],
          isNight ? 0.17 : 0.24,
          beat % 8 ? -0.36 : 0.32,
        );
      if (beat === 10) note("bell", high + 12, 0.12, 0.37);
      if (!beat && bar % 2 === 0) note("flute", high + 12, 0.12, -0.28, 7);
      return;
    }
    const fill = bar === 7 && beat >= 8;
    if ([0, 8, bar % 2 ? 10 : 6].includes(beat) || ((final || isBoss) && beat === 14))
      play("kick", isBoss ? 0.6 : 0.52);
    if (beat === 4 || beat === 12) play("snare", isBoss ? 0.38 : 0.32, 1, 0.08);
    if (beat % 2 === 0)
      play("hat", beat % 4 ? 0.135 : 0.069, beat % 4 ? 0.84 : 1.04, -0.35);
    if ((!beat && bar % 2 === 0) || fill || (isBoss && (beat === 0 || beat === 6 || beat === 12)))
      play(
        "taiko",
        beat % 2 ? 0.15 : isBoss ? 0.42 : 0.32,
        1 + (beat % 3) * 0.17,
        beat % 2 ? -0.31 : 0.28,
      );
    if ((beat === 3 || beat === 11) && !fill) play("stick", 0.125, 1.3, 0.5);
    if (beat % 4 === 0 || beat === 6 || beat === 14 || (isBoss && beat % 2 === 0))
      note(
        "bass",
        root + (beat === 6 ? 12 : beat === 14 ? 7 : 0),
        beat % 4 ? 0.23 : isBoss ? 0.38 : 0.32,
        0,
        beat % 4 ? 1.8 : 3.4,
      );
    if (beat % 4 === 2 || ((final || isBoss) && beat % 4 === 1)) {
      const tones = [third, fifth, high, fifth + 12];
      note(
        isNight && !isBoss ? "bell" : "koto",
        tones[(Math.floor(beat / 4) + phrase) % 4],
        0.16,
        beat % 8 < 4 ? -0.5 : 0.5,
      );
    }
    const line = (isBoss ? bossMelody : isNight ? nightMelody : melody)[bar];
    for (let i = 0; i < line.length; i += 3)
      if (line[i] === beat) {
        let n = line[i + 1],
          len = line[i + 2];
        if (phrase === 1 && bar < 4) {
          note("bell", n, 0.17, -0.15);
          note("koto", n - 12, 0.3, 0.17);
        } else if (phrase === 2 || bar >= 4) {
          note("flute", n, 0.24, 0.1, len * 0.94);
          note("koto", n - 12, 0.15, -0.38);
        } else note("koto", n, 0.36, 0.15);
        if (final && len > 2) note("bell", n + 12, 0.088, -0.42);
      }
  }

  private stopClock() {
    if (this.interval !== undefined) window.clearInterval(this.interval);
    this.interval = undefined;
  }
  private schedule = () => {
    if (this.muted || document.hidden || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const bpm =
      this.section === "social"
        ? 86
        : this.section === "menu"
        ? course === 4
          ? 84
          : 91
        : R.gameMode === "boss"
          ? 168
          : this.lap === 2
            ? 164
            : course === 4
              ? 146
              : 152;
    const step = 15 / bpm;
    if (this.nextBeat < now) this.nextBeat = now + 0.018;
    while (this.nextBeat < now + 0.38) {
      this.score(this.nextBeat, this.pulse++, step);
      this.nextBeat += step;
    }
  };

  private transition(section: string) {
    if (section !== this.section) {
      const prev = this.section;
      this.section = section;
      this.stopClock();
      this.applyLevels();
      if (section === "race" || section === "menu" || section === "social") {
        if (prev !== "paused" || section === "menu") this.pulse = 0;
        this.nextBeat = this.ctx.currentTime + 0.03;
      }
    }
    if (
      (section === "race" || section === "menu" || section === "social") &&
      this.interval === undefined
    ) {
      this.schedule();
      this.interval = window.setInterval(this.schedule, 90);
    }
  }

  private phase = 0;
  update(dt: number, phase?: number) {
    if (this.muted || document.hidden) return;
    const a = R.player,
      now = this.ctx.currentTime;
    this.lap = Math.min(2, Math.floor(a.d / track.length));
    const section = R.state === "race" && R.timer < 0 ? "countdown" : R.state;
    this.transition(section);
    if (section === "paused" || section === "finish") return;
    if (section !== "race") {
      this.lastRank = 6;
      this.wind(620, 0.075);
      this.gust(1200, 0.017);
      this.spray(2800, 0);
      this.skid(320, 0);
      this.jet(120, 0);
      this.target(this.echo.gain, 0.15);
      this.target(this.music.frequency, 9600);
      return;
    }
    const p = R.wrap(a.d),
      speed = clamp(a.v / 245),
      pan = clamp(0.5 + a.dx / 20) * 2 - 1;
    const water = p >= track.water[0] && p < track.water[1] && !a.air;
    const tunnel = p >= track.tunnel[0] && p < track.tunnel[1];
    const turbo = clamp(a.turbo * 4),
      drift = clamp(a.drift / 0.45);
    const pulse = 0.94 + 0.06 * sin(16 * now);
    this.wind(
      340 + 450 * speed,
      0.08 + speed * 0.23 + 0.065 * turbo,
      pan * 0.25,
    );
    this.gust(
      950 + 680 * speed + 145 * sin(now * 5),
      speed * (0.046 + 0.036 * a.slip + 0.06 * clamp(a.air / 3)),
      -pan * 0.35,
    );
    this.jet(
      220 + speed * 140 + turbo * 310,
      (0.23 * turbo + 0.09 * a.slip) * pulse,
    );
    this.skid(
      880 + drift * 1660 + 125 * sin(now * 57),
      drift * 0.15 * pulse * clamp(speed * 2),
      pan * 0.62,
    );
    this.spray(4100, water ? 0.044 * speed * pulse : 0, -pan * 0.45);
    this.target(this.echo.gain, tunnel ? 0.42 : 0.13, 0.16);
    this.target(
      this.music.frequency,
      tunnel ? 3700 : a.slow ? 2500 : 11000,
      0.15,
    );

    // Time the gust with the downstroke, even when the frame rate varies.
    const prev = this.phase;
    this.phase = phase ?? prev + dt * (6 + speed * 4);
    if (
      Math.sin(prev - 0.35) >= 0 &&
      Math.sin(this.phase - 0.35) < 0 &&
      now >= this.nextWing
    ) {
      this.nextWing = now + 0.19;
      this.rush(
        now,
        850 + Math.random() * 180,
        140,
        0.31,
        0.16 + 0.07 * speed,
        rnd() * 0.36,
      );
    }
    if (water && speed > 0.18 && now >= this.nextWater) {
      this.nextWater = now + 0.08 + Math.random() * 0.11;
      this.rush(now, 3000, 630, 0.22, 0.11 * speed, rnd() * 0.69);
      this.voice(
        "bell",
        now,
        0.041 * speed,
        1.58 + Math.random() * 1.1,
        rnd() * 0.67,
        this.fx,
        0.073,
        3.8,
      );
    }
    const rank = R.place();
    if (rank !== this.lastRank && R.timer > 1) {
      let side = 0,
        dist = 100;
      for (const b of R.racers)
        if (b.i && Math.abs(a.d - b.d) < dist) {
          side = Math.sign(b.x - a.x);
          dist = Math.abs(a.d - b.d);
        }
      if (now - (this.lastCue.get("pass") ?? -1) > 0.38) {
        this.lastCue.set("pass", now);
        const overtake = rank < this.lastRank;
        this.rush(now, overtake ? 1850 : 1100, 280, 0.47, 0.21, side * 0.8);
        this.voice(
          "koto",
          now,
          0.16,
          overtake ? 1.5 : 1.24,
          side * 0.45,
          this.fx,
          0.17,
          overtake ? 1.85 : 0.82,
        );
      }
    }
    this.lastRank = rank;
  }
  cue(name: string) {
    if (this.muted || document.hidden) return;
    const t = this.ctx.currentTime + 0.006;
    if (t - (this.lastCue.get(name) ?? -1) < (name === "bump" ? 0.32 : 0.06))
      return;
    this.lastCue.set(name, t);
    const run = (
      instrument: Instrument,
      notes: number[],
      spacing: number,
      volume: number,
    ) => {
      notes.forEach((note, i) =>
        this.voice(
          instrument,
          t + i * spacing,
          volume,
          2 ** ((note - 62) / 12),
          i % 2 ? 0.19 : -0.19,
        ),
      );
    };
    switch (name) {
      case "click":
        run("koto", [74, 81], 0.064, 0.29);
        break;
      case "start":
        this.transition("countdown");
        this.voice("taiko", t, 0.68);
        this.voice("taiko", t + 0.135, 0.31, 1.27, 0.28);
        run("bell", [69], 0, 0.44);
        break;
      case "count":
        this.voice("taiko", t, 0.61);
        run("bell", [69], 0, 0.42);
        break;
      case "go":
        this.transition("race");
        this.rush(t, 210, 2200, 0.65, 0.38);
        run("bell", [74, 81, 86], 0.056, 0.38);
        break;
      case "pause":
        this.transition("paused");
        run("koto", [74, 69], 0.078, 0.3);
        break;
      case "resume":
        run("koto", [69, 74], 0.078, 0.3);
        break;
      case "brake":
        this.rush(t, 2450, 310, 0.34, 0.22);
        this.voice("stick", t, 0.18, 0.76);
        break;
      case "driftReady":
        run("bell", [81, 86], 0.055, 0.33);
        break;
      case "turbo":
        this.rush(t, 260, 4400, 0.54, 0.48);
        this.rush(t + 0.067, 1180, 185, 0.75, 0.32);
        this.voice("taiko", t, 0.59, 0.9);
        this.voice("bass", t, 0.46, 1.1, 0.17, this.fx, 0.34, 4.2);
        run("koto", [62, 69, 74, 81], 0.041, 0.26);
        break;
      case "pickup":
        run("bell", [74, 78, 81, 86], 0.052, 0.33);
        this.voice("stick", t, 0.23, 1.6);
        break;
      case "coin":
        run("bell", [81, 88], 0.042, 0.24);
        break;
      case "buy":
        run("bell", [74, 81, 86, 93], 0.055, 0.36);
        this.voice("koto", t + 0.12, 0.32, 1.5);
        break;
      case "daily":
        run("koto", [69, 74, 78, 81, 86], 0.06, 0.36);
        run("bell", [81, 86, 93], 0.09, 0.34);
        break;
      case "bossRoar":
        this.voice("taiko", t, 0.78, 0.58);
        this.voice("bass", t, 0.65, 1.4, 0, this.fx, 0.68, 0.45);
        this.rush(t, 1200, 180, 0.65, 0.44);
        break;
      case "bossHit":
        this.voice("taiko", t, 0.8, 0.85);
        this.voice("snare", t, 0.52, 0.9);
        this.rush(t, 3200, 260, 0.48, 0.42);
        run("bell", [74, 86], 0.045, 0.34);
        break;
      case "bossDefeat":
        this.transition("finish");
        this.voice("taiko", t, 0.82, 0.72);
        this.voice("taiko", t + 0.22, 0.7, 1.0);
        this.voice("taiko", t + 0.48, 0.84, 1.32);
        this.rush(t, 520, 4800, 0.9, 0.34);
        run("koto", [62, 69, 74, 77, 81, 86, 93], 0.1, 0.46);
        run("bell", [74, 81, 86, 93], 0.22, 0.38);
        break;
      case "tourneyWin":
        this.voice("taiko", t, 0.72, 1.1);
        run("bell", [74, 78, 81, 86, 93], 0.08, 0.4);
        run("koto", [62, 69, 74, 81, 86], 0.09, 0.4);
        break;
      case "shield":
        run("bell", [62, 69, 76, 81, 88], 0.055, 0.34);
        this.rush(t, 5100, 880, 0.56, 0.14);
        break;
      case "block":
        run("bell", [86, 81, 86], 0.041, 0.33);
        this.voice("snare", t, 0.39, 1.56);
        break;
      case "vortex":
        for (let i = 0; i < 4; i++)
          this.rush(t + i * 0.115, 420, 3500, 0.54, 0.22, i % 2 ? -0.72 : 0.72);
        this.voice("flute", t, 0.235, 0.73, 0, this.fx, 0.58, 2.4);
        break;
      case "bump":
        this.voice("taiko", t, 0.42, 1.12);
        this.voice("stick", t, 0.31, 0.91);
        this.rush(t, 1350, 160, 0.26, 0.18);
        break;
      case "hit":
        this.voice("taiko", t, 0.63, 0.77);
        this.voice("snare", t, 0.36, 0.78);
        this.rush(t, 2860, 160, 0.45, 0.32);
        this.voice("bass", t, 0.6, 3, 0, this.fx, 0.51, 0.6);
        break;
      case "jump":
        this.rush(t, 650, 5700, 0.67, 0.23);
        run("koto", [62, 65, 69, 72, 74, 77], 0.065, 0.24);
        break;
      case "land":
        this.voice("kick", t, 0.63);
        this.voice("taiko", t, 0.53, 0.74);
        this.rush(t, 1240, 210, 0.43, 0.37);
        break;
      case "lap":
        this.voice("taiko", t, 0.45, 1.25);
        run("bell", [69, 74, 77, 81, 86], 0.094, 0.3);
        break;
      case "finish":
        this.transition("finish");
        this.rush(t, 640, 5400, 0.8, 0.24);
        this.voice("taiko", t, 0.63);
        this.voice("taiko", t + 0.28, 0.5, 1.35);
        this.voice("taiko", t + 0.71, 0.7);
        run("koto", [62, 69, 74, 77, 81, 86], 0.14, 0.47);
        run("bell", [74, 81, 86], 0.35, 0.35);
        for (const n of [50, 57, 65, 69])
          this.voice(
            "strings",
            t + 0.68,
            0.25,
            2 ** ((n - 50) / 12),
            rnd() * 0.45,
            this.fx,
            1.75,
          );
        break;
    }
  }
}

let audio: Soundtrack | undefined,
  muted = false;
export function unlock() {
  if (!audio && typeof AudioContext !== "undefined") {
    try {
      audio = new Soundtrack(new AudioContext({ latencyHint: "interactive" }));
      if (muted) audio.mute(true);
    } catch (error) {
      console.warn("Audio unavailable", error);
    }
  }
  audio?.resume();
}
export function setMuted(value: boolean) {
  muted = value;
  audio?.mute(value);
}
export function setMusicVolume(v: number) {
  musicVol = clamp(v);
  try {
    localStorage.setItem(VOL_MUSIC_KEY, String(musicVol));
  } catch {}
  audio?.applyLevels();
}
export function setSfxVolume(v: number) {
  sfxVol = clamp(v);
  try {
    localStorage.setItem(VOL_SFX_KEY, String(sfxVol));
  } catch {}
  audio?.applyLevels();
}
export function updateAudio(dt: number, phase?: number) {
  audio?.update(dt, phase);
}
export function cue(name: string) {
  audio?.cue(name);
}
