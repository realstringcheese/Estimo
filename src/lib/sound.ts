let ctx: AudioContext | null = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function playTone(
  freq: number,
  duration = 0.08,
  type: OscillatorType = "sine",
  gainValue = 0.08
) {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  gain.gain.setValueAtTime(gainValue, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

export function playRevealSound(tier: "bullseye" | "close" | "warm" | "far") {
  if (tier === "bullseye") {
    playTone(523.25, 0.14, "triangle", 0.12);
    setTimeout(() => playTone(659.25, 0.14, "triangle", 0.12), 80);
    setTimeout(() => playTone(783.99, 0.28, "triangle", 0.14), 160);
  } else if (tier === "close") {
    playTone(440, 0.12, "triangle", 0.1);
    setTimeout(() => playTone(554.37, 0.2, "triangle", 0.1), 80);
  } else if (tier === "warm") {
    playTone(392, 0.16, "sine", 0.08);
  } else {
    playTone(220, 0.2, "sawtooth", 0.05);
  }
}