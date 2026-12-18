const MUTE_KEY = "propertyverse_muted";
const SAMPLE_RATE = 22050;

let audioCtx = null;
let listenersAttached = false;
const wavCache = {};

function encodeWavDataUri(samples) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // linear PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clamped * 32767, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function synthesizeNotes(notes) {
  const totalSec = notes.reduce(
    (max, n) => Math.max(max, (n.delay || 0) + (n.duration || 0.12)),
    0.1
  );
  const totalSamples = Math.ceil((totalSec + 0.02) * SAMPLE_RATE);
  const mix = new Float32Array(totalSamples);

  for (const n of notes) {
    const startIdx = Math.floor((n.delay || 0) * SAMPLE_RATE);
    const len = Math.floor((n.duration || 0.12) * SAMPLE_RATE);
    const f0 = n.freq || 440;
    const f1 = n.endFreq || f0;
    const amp = n.gain ?? 0.35;
    let phase = 0;

    for (let i = 0; i < len && startIdx + i < totalSamples; i += 1) {
      const t = i / len;
      const freq = f0 + (f1 - f0) * t;
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;

      const attack = Math.min(1, i / Math.max(1, SAMPLE_RATE * 0.01));
      const release = Math.pow(1 - t, 1.5);
      const wave =
        n.type === "triangle"
          ? (2 / Math.PI) * Math.asin(Math.sin(phase))
          : Math.sin(phase);

      mix[startIdx + i] += wave * amp * attack * release;
    }
  }

  return encodeWavDataUri(mix);
}

function getSoundUri(name) {
  if (wavCache[name]) return wavCache[name];
  if (typeof btoa !== "function") return null;

  const specs = {
    dice: [
      { freq: 240, endFreq: 140, duration: 0.06, type: "triangle", gain: 0.38, delay: 0 },
      { freq: 300, endFreq: 160, duration: 0.06, type: "triangle", gain: 0.38, delay: 0.06 },
      { freq: 350, endFreq: 180, duration: 0.06, type: "triangle", gain: 0.38, delay: 0.12 },
      { freq: 410, endFreq: 210, duration: 0.07, type: "triangle", gain: 0.4, delay: 0.18 },
    ],
    coin: [
      { freq: 587, duration: 0.11, type: "sine", gain: 0.35, delay: 0 },
      { freq: 880, duration: 0.22, type: "sine", gain: 0.4, delay: 0.08 },
    ],
    rent: [
      { freq: 392, duration: 0.12, type: "triangle", gain: 0.35, delay: 0 },
      { freq: 294, duration: 0.22, type: "triangle", gain: 0.35, delay: 0.09 },
    ],
    tick: [{ freq: 780, duration: 0.07, type: "triangle", gain: 0.28, delay: 0 }],
    build: [
      { freq: 440, duration: 0.09, type: "triangle", gain: 0.35, delay: 0 },
      { freq: 554, duration: 0.09, type: "triangle", gain: 0.35, delay: 0.07 },
      { freq: 659, duration: 0.18, type: "triangle", gain: 0.4, delay: 0.14 },
    ],
    victory: [
      { freq: 523.25, duration: 0.15, type: "triangle", gain: 0.4, delay: 0 },
      { freq: 659.25, duration: 0.15, type: "triangle", gain: 0.4, delay: 0.11 },
      { freq: 783.99, duration: 0.15, type: "triangle", gain: 0.4, delay: 0.22 },
      { freq: 1046.5, duration: 0.4, type: "triangle", gain: 0.45, delay: 0.33 },
    ],
  };

  if (!specs[name]) return null;
  wavCache[name] = synthesizeNotes(specs[name]);
  return wavCache[name];
}

function getOrCreateContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getOrCreateContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

if (typeof window !== "undefined" && !listenersAttached) {
  listenersAttached = true;
  const onFirstGesture = () => {
    unlockAudio();
  };
  window.addEventListener("pointerdown", onFirstGesture, { passive: true });
  window.addEventListener("keydown", onFirstGesture, { passive: true });
  window.addEventListener("touchstart", onFirstGesture, { passive: true });
}

export function isSoundMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "true" : "false");
  } catch {
    // ignore storage errors
  }
}

function playSoundClip(name, fallbackNotes) {
  if (isSoundMuted() || typeof window === "undefined") return;
  const uri = getSoundUri(name);
  if (uri && typeof Audio !== "undefined") {
    try {
      const audio = new Audio(uri);
      audio.volume = 0.65;
      const promise = audio.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {
          playFallbackWebAudio(fallbackNotes);
        });
      }
      return;
    } catch {
      // fall through to Web Audio fallback
    }
  }
  playFallbackWebAudio(fallbackNotes);
}

function playFallbackWebAudio(notes) {
  const ctx = getOrCreateContext();
  if (!ctx || !notes?.length) return;
  const run = () => {
    for (const n of notes) {
      const now = ctx.currentTime + (n.delay || 0);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = n.type || "sine";
      osc.frequency.setValueAtTime(n.freq || 440, now);
      if (n.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(n.endFreq, now + (n.duration || 0.12));
      }
      amp.gain.setValueAtTime(0.001, now);
      amp.gain.linearRampToValueAtTime(n.gain || 0.25, now + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.001, now + (n.duration || 0.12));
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (n.duration || 0.12) + 0.03);
    }
  };
  if (ctx.state === "suspended") {
    ctx.resume().then(run).catch(() => {});
  } else {
    run();
  }
}

export function playDiceRoll() {
  playSoundClip("dice", [
    { freq: 240, endFreq: 140, duration: 0.06, type: "triangle", gain: 0.25, delay: 0 },
    { freq: 340, endFreq: 170, duration: 0.06, type: "triangle", gain: 0.25, delay: 0.08 },
  ]);
}

export function playCoin() {
  playSoundClip("coin", [
    { freq: 587, duration: 0.1, type: "sine", gain: 0.25, delay: 0 },
    { freq: 880, duration: 0.2, type: "sine", gain: 0.28, delay: 0.08 },
  ]);
}

export function playRentPay() {
  playSoundClip("rent", [
    { freq: 392, duration: 0.12, type: "triangle", gain: 0.25, delay: 0 },
    { freq: 294, duration: 0.2, type: "triangle", gain: 0.25, delay: 0.09 },
  ]);
}

export function playAuctionTick() {
  playSoundClip("tick", [{ freq: 780, duration: 0.07, type: "triangle", gain: 0.2, delay: 0 }]);
}

export function playBuild() {
  playSoundClip("build", [
    { freq: 440, duration: 0.09, type: "triangle", gain: 0.25, delay: 0 },
    { freq: 659, duration: 0.18, type: "triangle", gain: 0.28, delay: 0.09 },
  ]);
}

export function playVictory() {
  playSoundClip("victory", [
    { freq: 523.25, duration: 0.15, type: "triangle", gain: 0.28, delay: 0 },
    { freq: 783.99, duration: 0.3, type: "triangle", gain: 0.3, delay: 0.15 },
  ]);
}
