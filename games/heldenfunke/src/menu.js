// Heldenwahl: freie Helden zeigen ihren Namen, gesperrte nur eine Silhouette.
import { HERO_IDS, getHero } from './heroes.js';

export function heroList(save, known) {
  const ids = [...new Set([...HERO_IDS, ...known])];
  return ids.map((id) => {
    const hasPack = HERO_IDS.includes(id);
    const free = hasPack && (id === HERO_IDS[0] || save.unlocked.includes(id));
    return { id, name: free ? getHero(id).name : '???', locked: !free };
  });
}
