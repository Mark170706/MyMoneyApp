/** Тактильный отклик и короткие звуки. Настройки читаются из модуля, чтобы не тянуть их через пропсы. */
let soundOn = true;
let hapticsOn = true;
export const setFeedbackPrefs = (sound: boolean, haptics: boolean) => {
  soundOn = sound;
  hapticsOn = haptics;
};

type Kind = 'tap' | 'success' | 'warn' | 'delete' | 'celebrate';

const VIBRO: Record<Kind, number | number[]> = {
  tap: 8,
  success: [10, 30, 14],
  warn: [20, 40, 20],
  delete: 18,
  celebrate: [12, 40, 12, 40, 30],
};

const TONES: Record<Kind, [number, number][]> = {
  tap: [[660, 0.03]],
  success: [[880, 0.06], [1320, 0.09]],
  warn: [[440, 0.08], [330, 0.12]],
  delete: [[300, 0.07]],
  celebrate: [[784, 0.07], [988, 0.07], [1175, 0.07], [1568, 0.16]],
};

let ctx: AudioContext | null = null;

/**
 * В iOS Safari нет navigator.vibrate, но с iOS 18 переключатель <input type="checkbox" switch>
 * даёт системный тактильный отклик при нажатии. Кликаем по скрытому переключателю.
 */
let iosSwitch: HTMLLabelElement | null = null;
function iosHaptic() {
  if (typeof document === 'undefined') return;
  if (!iosSwitch) {
    iosSwitch = document.createElement('label');
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    iosSwitch.appendChild(input);
    document.body.appendChild(iosSwitch);
  }
  iosSwitch.click();
}

function play(kind: Kind) {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    let t = ctx.currentTime;
    for (const [freq, dur] of TONES[kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur * 0.85;
    }
  } catch {
    /* звук не критичен */
  }
}

export function feedback(kind: Kind = 'tap') {
  if (hapticsOn) {
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(VIBRO[kind]);
      } catch {
        /* не поддерживается */
      }
    } else {
      iosHaptic();
    }
  }
  if (soundOn && kind !== 'tap') play(kind);
}
