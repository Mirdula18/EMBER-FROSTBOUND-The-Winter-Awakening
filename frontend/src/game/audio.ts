// DECISION: generate SFX with the Web Audio API so the demo needs no audio files or network requests.
let context: AudioContext | null = null;
let muted = false;

type ToneOptions = {
  type?: OscillatorType;
  gain?: number;
  glideTo?: number;
  delayMs?: number;
};

export function isGameMuted(): boolean {
  return muted;
}

export function setGameMuted(value: boolean): void {
  muted = value;
}

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === 'suspended') void context.resume().catch(() => undefined);
  return context;
}

/** Plays one short tone. Safe to call before the browser unlocks audio; it simply stays silent then. */
export function playTone(frequency: number, durationMs: number, options: ToneOptions = {}): void {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;

  const start = ctx.currentTime + (options.delayMs ?? 0) / 1000;
  const end = start + durationMs / 1000;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = options.type ?? 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  if (options.glideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(options.glideTo, end);
  }

  const peak = options.gain ?? 0.08;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.02, durationMs / 3000));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}
