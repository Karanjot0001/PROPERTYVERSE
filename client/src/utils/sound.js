const MUTE_KEY = "propertyverse_muted";

let audioCtx = null;
let listenersAttached = false;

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
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  try {
    // Play a 1-sample silent buffer to unlock iOS/macOS Safari Web Audio
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // ignore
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

function scheduleTone(ctx, { freq, endFreq, duration, type, gain, delay }) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  amp.gain.setValueAtTime(0.001, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playTone({
  freq = 440,
  endFreq = null,
  duration = 0.14,
  type = "sine",
  gain = 0.18,
  delay = 0,
}) {
  if (isSoundMuted()) return;
  const ctx = getOrCreateContext();
  if (!ctx) return;

  const params = { freq, endFreq, duration, type, gain, delay };
  if (ctx.state === "suspended") {
    ctx
      .resume()
      .then(() => {
        scheduleTone(ctx, params);
      })
      .catch(() => {});
  } else {
    scheduleTone(ctx, params);
  }
}

export function playDiceRoll() {
  [0, 0.06, 0.12, 0.19].forEach((delay, idx) => {
    playTone({
      freq: 240 + idx * 55,
      endFreq: 140,
      duration: 0.06,
      type: "triangle",
      gain: 0.18,
      delay,
    });
  });
}

export function playCoin() {
  playTone({ freq: 587, duration: 0.1, type: "sine", gain: 0.18, delay: 0 });
  playTone({ freq: 880, duration: 0.18, type: "sine", gain: 0.2, delay: 0.07 });
}

export function playRentPay() {
  playTone({ freq: 392, duration: 0.11, type: "triangle", gain: 0.18, delay: 0 });
  playTone({ freq: 294, duration: 0.18, type: "triangle", gain: 0.18, delay: 0.08 });
}

export function playAuctionTick() {
  playTone({ freq: 760, duration: 0.06, type: "square", gain: 0.1, delay: 0 });
}

export function playBuild() {
  playTone({ freq: 440, duration: 0.09, type: "triangle", gain: 0.18, delay: 0 });
  playTone({ freq: 554, duration: 0.09, type: "triangle", gain: 0.18, delay: 0.07 });
  playTone({ freq: 659, duration: 0.16, type: "triangle", gain: 0.2, delay: 0.14 });
}

export function playVictory() {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playTone({
      freq,
      duration: idx === 3 ? 0.38 : 0.15,
      type: "triangle",
      gain: 0.22,
      delay: idx * 0.11,
    });
  });
}
