class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playLaser(overdrive: boolean): void {
    this.playTone(overdrive ? 880 : 620, overdrive ? 310 : 240, 0.07, 'triangle', overdrive ? 0.055 : 0.03);
  }

  playOverdrive(isFast: boolean): void {
    this.playTone(440, 660, 0.14, 'triangle', 0.11, 0);
    this.playTone(554, 880, 0.18, 'triangle', 0.11, 0.07);
    if (isFast) {
      this.playTone(659, 1318, 0.24, 'sine', 0.12, 0.13);
    }
  }

  playShieldCrack(): void {
    this.playTone(260, 120, 0.18, 'sawtooth', 0.08, 0);
    this.playTone(170, 95, 0.16, 'triangle', 0.07, 0.06);
  }

  playUpgrade(): void {
    this.playTone(523, 523, 0.1, 'triangle', 0.1, 0);
    this.playTone(659, 659, 0.1, 'triangle', 0.1, 0.08);
    this.playTone(784, 1046, 0.2, 'sine', 0.12, 0.16);
  }

  playEvolution(): void {
    this.playTone(440, 554, 0.12, 'triangle', 0.11, 0);
    this.playTone(554, 659, 0.12, 'triangle', 0.11, 0.09);
    this.playTone(659, 880, 0.16, 'triangle', 0.12, 0.18);
    this.playTone(880, 1318, 0.28, 'sine', 0.14, 0.28);
  }

  playBossAlert(): void {
    this.playTone(220, 180, 0.22, 'sawtooth', 0.08, 0);
    this.playTone(220, 165, 0.24, 'sawtooth', 0.08, 0.28);
  }

  playVictory(): void {
    const notes = [523, 659, 784, 1046];
    for (let i = 0; i < notes.length; i += 1) {
      this.playTone(notes[i], notes[i] * 1.02, 0.22, 'triangle', 0.11, i * 0.11);
    }
  }

  playDefeat(): void {
    this.playTone(340, 220, 0.2, 'triangle', 0.09, 0);
    this.playTone(220, 140, 0.28, 'sine', 0.08, 0.18);
  }
}

export const soundEngine = new SoundEngine();

export function speakMathPrompt(text: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.94;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Silent no-op fallback when speech synthesis is unavailable.
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors.
  }
}
