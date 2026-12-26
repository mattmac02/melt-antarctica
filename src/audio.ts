// Recorded CC0 sound effects (OpenGameArt), see SOURCES.md.
// No audio before first user interaction; buffers lazy-load on first play.
//
// BUILD R7 sound fix. Root cause of "no sound at all" on the live build:
// the mix was far too quiet to hear on laptop speakers. The wind loop's
// recording averages about -20 dBFS and was played at gain 0.05-0.35
// through a 0.8 master (roughly -42 dBFS average), footsteps averaged
// -32 dBFS at gain 0.3 (about -44 dBFS), tool steam/hum similar. Only
// rare UI coin/chime peaks were ever audible. On top of that the context
// was created once and never resumed if the browser started it suspended,
// the sound toggle/volume never unlocked or confirmed playback, and every
// load/decode error was swallowed silently, so there was no way to tell
// "muted" from "broken" from "too quiet".
// Fixes: much hotter mix (see engine.ts gains) through a compressor so
// peaks cannot clip, resume() on every user gesture, toggle/volume give
// audible confirmation, errors logged, and a diagnostics readout
// (audio.state()) shown in the pause panel and on window.__meltAudio.
//
// BUILD R8 sound fix. On the live GitHub Pages build the bundle is a
// single inlined index.html, so every imported .mp3 arrives here as a
// base64 data URI (wind alone is ~110k characters), and the packaging
// left the bundler's "./" asset prefix in front of it, so the browser
// resolved "./data:audio/..." as a giant relative path and fetched it;
// the server rejected that as HTTP 414 URI Too Long and no sound ever
// loaded on Pages, even though the Space build (real asset files,
// short paths) worked. The same prefix broke inlined textures. Fix:
// packaging strips the prefix, and the engine never fetches a data URI.
// Data URIs are base64-decoded straight to an ArrayBuffer in code;
// only short real paths (Space build, assets/sounds/ on Pages) fetch.
import windUrl from "./assets/audio/wind.mp3";
import crackUrl from "./assets/audio/crack.mp3";
import dripUrl from "./assets/audio/drip.mp3";
import steamUrl from "./assets/audio/steam.mp3";
import clickUrl from "./assets/audio/click.mp3";
import coinUrl from "./assets/audio/coin.mp3";
import rumbleUrl from "./assets/audio/rumble.mp3";
import heartbeatUrl from "./assets/audio/heartbeat.mp3";
import chimeUrl from "./assets/audio/chime.mp3";
import splashUrl from "./assets/audio/splash.mp3";
import generatorUrl from "./assets/audio/generator.mp3";
import step1Url from "./assets/audio/step1.mp3";
import step2Url from "./assets/audio/step2.mp3";
import step3Url from "./assets/audio/step3.mp3";
import step4Url from "./assets/audio/step4.mp3";
import step5Url from "./assets/audio/step5.mp3";

export type SfxName = "crack" | "drip" | "click" | "coin" | "rumble" | "chime" | "steamBurst" | "splash" | "step";

const URLS: Record<string, string> = {
  wind: windUrl, crack: crackUrl, drip: dripUrl, steam: steamUrl,
  click: clickUrl, coin: coinUrl, rumble: rumbleUrl,
  heartbeat: heartbeatUrl, chime: chimeUrl, splash: splashUrl,
  generator: generatorUrl, toolhum: generatorUrl,
  step1: step1Url, step2: step2Url, step3: step3Url, step4: step4Url, step5: step5Url,
};

/**
 * Decode a data URI to bytes without fetch(). Fetching a long inlined
 * data URI is what produced HTTP 414 on the live build; atob() on the
 * payload is local and cannot hit a URL length limit.
 */
function dataUriToArrayBuffer(url: string): ArrayBuffer {
  const comma = url.indexOf(",");
  if (comma < 0) throw new Error("malformed data URI");
  const meta = url.slice(0, comma);
  const payload = url.slice(comma + 1);
  if (/;base64$/i.test(meta) || meta.includes(";base64;")) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer as ArrayBuffer;
  }
  const text = decodeURIComponent(payload);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 0xff;
  return bytes.buffer as ArrayBuffer;
}

export interface AudioState {
  context: string; // "not created" | "running" | "suspended" | ...
  muted: boolean;
  volume: number;
  masterGain: number;
  loops: string[];
  buffersLoaded: number;
  lastError: string | null;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private lastError: string | null = null;
  volume = 0.9;
  muted = false;

  /**
   * Call from any user gesture (click, key, touch). Creates the context on
   * first call and resumes it on every call, so a browser that started it
   * suspended (autoplay policy) recovers on the next interaction instead
   * of staying silent forever. Starts the wind ambience immediately.
   */
  unlock() {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          this.lastError = "Web Audio not supported in this browser";
          console.warn("[melt-audio]", this.lastError);
          return;
        }
        this.ctx = new Ctor();
        // Hot mix through a compressor: ambience is clearly audible at
        // default volume, peaks (coin, crack) cannot clip.
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.24;
        comp.connect(this.ctx.destination);
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(comp);
        this.ctx.addEventListener("statechange", () => {
          console.info("[melt-audio] context", this.ctx?.state);
        });
        console.info("[melt-audio] context created, state", this.ctx.state);
        void this.startLoop("wind", 0.5, 1);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().then(
          () => console.info("[melt-audio] context resumed, state", this.ctx?.state),
          (err) => {
            this.lastError = "resume failed: " + String(err);
            console.warn("[melt-audio]", this.lastError);
          },
        );
      }
    } catch (err) {
      this.lastError = "unlock failed: " + String(err);
      console.warn("[melt-audio]", this.lastError);
    }
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.setVolume(this.volume);
  }

  /** Diagnostics for the pause panel / console. */
  state(): AudioState {
    return {
      context: this.ctx ? this.ctx.state : "not created",
      muted: this.muted,
      volume: this.volume,
      masterGain: this.master ? Number(this.master.gain.value.toFixed(3)) : 0,
      loops: [...this.loops.keys()],
      buffersLoaded: this.buffers.size,
      lastError: this.lastError,
    };
  }

  /**
   * Audible confirmation for the sound toggle / test button: unlocks,
   * resumes, and plays a clear chime + click. Returns the state after.
   */
  async test(): Promise<AudioState> {
    this.lastError = null;
    this.unlock();
    // Wait for the wind loop to actually start so the readout the player
    // sees is the truth, not a snapshot taken while it was still loading.
    await this.startLoop("wind", 0.5, 1);
    this.play("chime", 0.9, 0);
    window.setTimeout(() => this.play("click", 0.9, 0), 140);
    return this.state();
  }

  private load(name: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(name);
    if (cached) return Promise.resolve(cached);
    const pending = this.loading.get(name);
    if (pending) return pending;
    const url = URLS[name];
    if (!url || !this.ctx) return Promise.resolve(null);
    // Never fetch a data URI (HTTP 414 on the inlined Pages build) or
    // any implausibly long URL: decode inlined bytes locally, fetch
    // only short real paths.
    // A bundler may prefix an inlined asset with "./", turning the data
    // URI into a giant relative path the browser then fetches (the
    // original HTTP 414). Strip that prefix before deciding.
    const clean = url.startsWith("./data:") ? url.slice(2) : url;
    const bytes: Promise<ArrayBuffer> = clean.startsWith("data:")
      ? Promise.resolve().then(() => dataUriToArrayBuffer(clean))
      : url.length > 2048
        ? Promise.reject(new Error("refusing to fetch " + url.length + "-char URL for " + name))
        : fetch(url).then((r) => {
            if (!r.ok) throw new Error("fetch " + name + " HTTP " + r.status);
            return r.arrayBuffer();
          });
    const p = bytes
      .then((buf) => this.ctx!.decodeAudioData(buf))
      .then((decoded) => {
        this.buffers.set(name, decoded);
        this.lastError = null;
        return decoded;
      })
      .catch((err) => {
        this.lastError = "load " + name + " failed: " + String(err);
        console.warn("[melt-audio]", this.lastError);
        this.loading.delete(name); // allow a later retry
        return null;
      });
    this.loading.set(name, p);
    return p;
  }

  /** One-shot with pitch variation, optional stereo pan (-1..1) and
   *  lowpass muffling for distant/deep sounds. Real recorded CC0 only. */
  play(name: SfxName, gain = 0.5, rateJitter = 0.12, pan = 0, lowpassHz = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const key = name === "steamBurst" ? "steam"
      : name === "step" ? "step" + (1 + Math.floor(Math.random() * 5))
      : name;
    void this.load(key).then((buf) => {
      if (!buf || !this.ctx || !this.master) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      let node: AudioNode = src;
      if (lowpassHz > 0) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = lowpassHz;
        node.connect(filter);
        node = filter;
      }
      node.connect(g);
      if (pan !== 0 && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        g.connect(panner).connect(this.master);
      } else {
        g.connect(this.master);
      }
      src.start();
    });
  }

  async startLoop(name: string, gain: number, rate: number) {
    if (!this.ctx || !this.master || this.loops.has(name)) return;
    const buf = await this.load(name);
    if (!buf || !this.ctx || !this.master || this.loops.has(name)) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.4);
    src.connect(g).connect(this.master);
    src.start();
    this.loops.set(name, { src, gain: g });
    console.info("[melt-audio] loop started", name, "gain", gain.toFixed(2), "context", this.ctx.state);
  }

  setLoop(name: string, on: boolean, gain: number, rate = 1) {
    if (on) {
      const existing = this.loops.get(name);
      if (existing && this.ctx) {
        existing.gain.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.15);
        existing.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.2);
      } else if (this.ctx) {
        void this.startLoop(name, gain, rate);
      }
    } else {
      const existing = this.loops.get(name);
      if (existing && this.ctx) {
        existing.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        const src = existing.src;
        window.setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 700);
        this.loops.delete(name);
      }
    }
  }
}

export const audio = new AudioEngine();

// Console / probe diagnostics: __meltAudio.state(), __meltAudio.test()
(window as unknown as { __meltAudio?: AudioEngine }).__meltAudio = audio;
