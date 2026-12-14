import type { MedalTier } from '../types';

const SOUND_STORAGE_KEY = 'toanvui3_sound_enabled';

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved !== null) {
        this.enabled = saved === 'true';
      }
    } catch {
      this.enabled = true;
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    startTimeOffset: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.16
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + startTimeOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(620, 0, 0.06, 'sine', 0.08);
  }

  public playCorrect(streak = 1): void {
    // Cheerful ascending chime; rises slightly with streak up to +6 semitones
    const semitoneShift = Math.min(streak - 1, 6);
    const mult = Math.pow(2, semitoneShift / 12);
    this.playTone(523.25 * mult, 0, 0.14, 'triangle', 0.17); // C5
    this.playTone(659.25 * mult, 0.075, 0.16, 'triangle', 0.18); // E5
    this.playTone(783.99 * mult, 0.15, 0.24, 'sine', 0.19); // G5
  }

  public playWrong(): void {
    // Gentle, encouraging low marimba boop
    this.playTone(280, 0, 0.14, 'sine', 0.13);
    this.playTone(220, 0.11, 0.2, 'sine', 0.11);
  }

  public playMedalFanfare(tier: MedalTier): void {
    if (tier === 'none') {
      this.playTone(392, 0, 0.16, 'triangle', 0.14);
      this.playTone(440, 0.15, 0.25, 'triangle', 0.14);
      return;
    }

    const baseNotes =
      tier === 'diamond'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : tier === 'gold'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : tier === 'silver'
        ? [440, 554.37, 659.25, 880]
        : [392, 493.88, 587.33, 783.99];

    baseNotes.forEach((freq, idx) => {
      const isLast = idx === baseNotes.length - 1;
      this.playTone(freq, idx * 0.1, isLast ? 0.45 : 0.16, 'triangle', isLast ? 0.2 : 0.16);
    });
  }

  public playConfirmChime(): void {
    this.playTone(587.33, 0, 0.14, 'sine', 0.15);
    this.playTone(739.99, 0.09, 0.16, 'sine', 0.16);
    this.playTone(880, 0.18, 0.18, 'sine', 0.17);
    this.playTone(1174.66, 0.28, 0.36, 'triangle', 0.18);
  }
}

export const soundManager = new SoundManager();
