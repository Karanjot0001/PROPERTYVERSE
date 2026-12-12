const MUTE_KEY = "propertyverse_muted";

let audioCtx = null;

function getContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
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

function playTone({ freq = 440, endFreq = null, duration = 0.12, type = "sine", gain = 0.08, delay = 0 }) {
  if (isSoundMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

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
  osc.stop(now + duration + 0.02);
}

export function playDiceRoll() {
  [0, 0.06, 0.12, 0.19].forEach((delay, idx) => {
    playTone({
      freq: 220 + idx * 45,
      endFreq: 140,
      duration: 0.05,
      type: "triangle",
      gain: 0.07,
      delay,
    });
  });
}

export function playCoin() {
  playTone({ freq: 587, duration: 0.09, type: "sine", gain: 0.07, delay: 0 });
  playTone({ freq: 880, duration: 0.16, type: "sine", gain: 0.08, delay: 0.07 });
}

export function playRentPay() {
  playTone({ freq: 392, duration: 0.1, type: "triangle", gain: 0.07, delay: 0 });
  playTone({ freq: 294, duration: 0.16, type: "triangle", gain: 0.07, delay: 0.08 });
}

export function playAuctionTick() {
  playTone({ freq: 760, duration: 0.05, type: "square", gain: 0.035, delay: 0 });
}

export function playBuild() {
  playTone({ freq: 440, duration: 0.08, type: "triangle", gain: 0.07, delay: 0 });
  playTone({ freq: 554, duration: 0.08, type: "triangle", gain: 0.07, delay: 0.07 });
  playTone({ freq: 659, duration: 0.14, type: "triangle", gain: 0.08, delay: 0.14 });
}

export function playVictory() {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playTone({
      freq,
      duration: idx === 3 ? 0.35 : 0.14,
      type: "triangle",
      gain: 0.09,
      delay: idx * 0.11,
    });
  });
}
