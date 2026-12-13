// Company: the owner coming and going. The camera says whether they are here;
// the main process keeps how long they were apart and decides when seeing them
// is a reunion. On a reunion the body lights up and, when the moment is free,
// Anygoshi speaks first. While apart, the body shows that it misses them.
import type { Display } from '../display';
import { OwnerWatch } from './owner-watch';

// After lighting up, a beat before speaking.
const speakAfterMs = 700;

/**
 * `speakFirst` starts a turn in which Anygoshi greets the owner; it returns
 * false when the moment is not free (the owner is talking, a turn is running,
 * the microphone is muted). Returns the function to feed camera sightings to.
 */
export function bindCompany(display: Display, speakFirst: () => boolean): (face: boolean) => void {
  window.anygoshi.onLonging(level => display.setLonging(level));

  async function here(arrived: boolean): Promise<void> {
    const reunion = await window.anygoshi.ownerHere();
    if (!reunion || !arrived) return;
    display.meetOwner(reunion.longing);
    setTimeout(() => speakFirst(), speakAfterMs);
  }

  const watch = new OwnerWatch({
    arrived: () => void here(true).catch(error => console.warn('Falha ao notar o dono.', error)),
    stillHere: () => void here(false).catch(error => console.warn('Falha ao notar o dono.', error)),
  });
  return face => watch.sample(face, performance.now() / 1000);
}
