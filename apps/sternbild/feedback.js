// Rückmeldung für die Sinne: Klang (nur wenn eingeschaltet) und Vibration (nur wo das Gerät sie kann).
import { createSound } from './sound.js';
import { S } from './state.js';
import { buzz } from './motion.js';

const snd = createSound();
const PATTERNS = { ignite: 10, milestone: [20, 40, 20], rank: [20, 40, 20], finale: [30, 50, 30, 50, 90] };

export function feedback(kind, lit = 1) {
  if (S.settings.sound) snd.play(kind, lit);
  buzz(PATTERNS[kind] ?? 10);
}
