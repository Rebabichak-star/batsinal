let sharedAudioContext: AudioContext | null = null;

interface ActiveHum {
  stop: () => void;
}

let activeHum: ActiveHum | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const AudioCtx =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    return null;
  }

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

async function ensureAudioRunning(ctx: AudioContext): Promise<boolean> {
  if (ctx.state === 'running') {
    return true;
  }

  if (ctx.state === 'closed') {
    return false;
  }

  try {
    const resumed = await Promise.race([
      ctx.resume().then(() => (ctx.state as string) === 'running'),
      new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(false), 120);
      }),
    ]);
    return resumed && (ctx.state as string) === 'running';
  } catch {
    return false;
  }
}

function playTone(
  ctx: AudioContext,
  options: {
    freqStart: number;
    freqEnd?: number;
    startOffset: number;
    duration: number;
    gainPeak: number;
    type?: OscillatorType;
  },
): void {
  const now = ctx.currentTime + options.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? 'triangle';
  osc.frequency.setValueAtTime(options.freqStart, now);
  if (options.freqEnd !== undefined && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, options.freqEnd),
      now + options.duration,
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(options.gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + options.duration + 0.02);
}

/**
 * Chamado dramático de 2 notas + grave sintetizado ao acender o Bat-Sinal.
 * Retorna `false` se o navegador bloqueou o autoplay (AudioContext suspenso).
 */
export async function playBatSignalAlert(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;

  const running = await ensureAudioRunning(ctx);
  if (!running) {
    return false;
  }

  try {
    // Sub-grave atmosférico
    playTone(ctx, {
      freqStart: 92.5,
      freqEnd: 73.42,
      startOffset: 0,
      duration: 0.75,
      gainPeak: 0.16,
      type: 'sine',
    });
    // Quinta ascendente heroica
    playTone(ctx, {
      freqStart: 293.66,
      startOffset: 0.02,
      duration: 0.24,
      gainPeak: 0.14,
      type: 'triangle',
    });
    playTone(ctx, {
      freqStart: 440,
      freqEnd: 466.16,
      startOffset: 0.22,
      duration: 0.5,
      gainPeak: 0.18,
      type: 'sawtooth',
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Ping curto quando um membro responde ao chamado.
 */
export function playResponsePing(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  if (ctx.state !== 'running') {
    return;
  }

  try {
    playTone(ctx, {
      freqStart: 587.33,
      freqEnd: 880,
      startOffset: 0,
      duration: 0.16,
      gainPeak: 0.11,
      type: 'sine',
    });
  } catch {
    // Ignorar erro de áudio
  }
}

/**
 * Zumbido crescente do holofote carregando durante os 2 segundos segurando o botão.
 */
export function startHoldHum(durationMs = 2000): void {
  stopHoldHum();

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }

  try {
    const now = ctx.currentTime;
    const durationSec = Math.max(0.2, durationMs / 1000);

    const lowOsc = ctx.createOscillator();
    const harmonicOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    lowOsc.type = 'sawtooth';
    lowOsc.frequency.setValueAtTime(68, now);
    lowOsc.frequency.exponentialRampToValueAtTime(196, now + durationSec);

    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(136, now);
    harmonicOsc.frequency.exponentialRampToValueAtTime(392, now + durationSec);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + durationSec);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.065, now + 0.18);
    masterGain.gain.exponentialRampToValueAtTime(0.1, now + durationSec);

    lowOsc.connect(filter);
    harmonicOsc.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    lowOsc.start(now);
    harmonicOsc.start(now);

    let stopped = false;
    activeHum = {
      stop: () => {
        if (stopped) return;
        stopped = true;
        try {
          const stopAt = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(stopAt);
          masterGain.gain.setValueAtTime(
            Math.max(0.0001, masterGain.gain.value),
            stopAt,
          );
          masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.05);
          lowOsc.stop(stopAt + 0.06);
          harmonicOsc.stop(stopAt + 0.06);
        } catch {
          // Ignorar erro ao encerrar oscilador
        }
      },
    };
  } catch {
    activeHum = null;
  }
}

export function stopHoldHum(): void {
  if (activeHum) {
    activeHum.stop();
    activeHum = null;
  }
}

/**
 * Confirmação firme ao completar os 2 segundos segurando o botão.
 */
export function playHoldComplete(): void {
  stopHoldHum();

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }

  try {
    playTone(ctx, {
      freqStart: 220,
      freqEnd: 440,
      startOffset: 0,
      duration: 0.14,
      gainPeak: 0.12,
      type: 'triangle',
    });
    playTone(ctx, {
      freqStart: 587.33,
      startOffset: 0.12,
      duration: 0.28,
      gainPeak: 0.15,
      type: 'sine',
    });
  } catch {
    // Ignorar erro de áudio
  }
}
