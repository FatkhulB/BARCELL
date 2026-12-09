"use client";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

function playTone(freq: number, durationMs: number, type: OscillatorType = "sine", gainPeak = 0.06) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationMs / 1000 + 0.02);
}

/**
 * Lightweight Web Audio tactile sound cues (PRD.md §8).
 * Muted by default; only fires when user enables audio in Preferences/Header.
 */
export function playTactileSound(
  kind: "tick" | "step_pass" | "star_win" | "error" | "dojo_hit",
  enabled: boolean
): void {
  if (!enabled) return;
  try {
    if (kind === "tick") {
      playTone(540, 35, "triangle", 0.03);
    } else if (kind === "dojo_hit") {
      playTone(720, 65, "sine", 0.05);
    } else if (kind === "step_pass") {
      playTone(523.25, 90, "sine", 0.05);
      setTimeout(() => playTone(659.25, 130, "sine", 0.05), 85);
    } else if (kind === "star_win") {
      playTone(523.25, 110, "sine", 0.06);
      setTimeout(() => playTone(659.25, 110, "sine", 0.06), 100);
      setTimeout(() => playTone(783.99, 130, "sine", 0.06), 200);
      setTimeout(() => playTone(1046.5, 220, "triangle", 0.07), 310);
    } else if (kind === "error") {
      playTone(210, 120, "sawtooth", 0.035);
    }
  } catch {
    // Ignore audio policy errors silently
  }
}
