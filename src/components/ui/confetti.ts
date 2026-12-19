import confetti from 'canvas-confetti';
import { feedback } from '../../lib/feedback';

/** Конфетти с двух сторон: закрытие долга, удержание бюджета */
export function celebrate() {
  feedback('celebrate');
  const colors = ['#3ddc97', '#6ff2c0', '#ffd24c', '#ffffff', '#4cc3ff'];
  const end = Date.now() + 900;
  (function frame() {
    confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
    confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
