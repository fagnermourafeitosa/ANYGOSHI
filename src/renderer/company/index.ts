// Company: the owner coming and going. The camera says whether they are here;
// the main process keeps how long they were apart and decides when seeing them
// is a reunion. On a reunion the body lights up and, when the moment is free,
// Anygoshi speaks first. While apart, the body shows that it misses them.
import type { Display } from '../display';
import { OwnerWatch } from './owner-watch';

// After lighting up, a beat before speaking.
const speakAfterMs = 700;

// A greeting uses local speech only. The camera supplies presence, never identity.
export function bindCompany(display: Display, speakFirst: () => boolean): (face: boolean) => void {
  window.anygoshi.onLonging(level => display.setLonging(level));
  // The first time it sees the owner after opening, it greets them locally.
  let greeted = false;
  let visible = false;

  async function here(arrived: boolean): Promise<void> {
    const reunion = await window.anygoshi.ownerHere();
    if (!arrived || (greeted && !reunion) || display.focused) return;
    if (reunion) display.meetOwner(reunion.longing);
    setTimeout(() => { if (visible && speakFirst()) greeted = true; }, speakAfterMs);
  }

  const watch = new OwnerWatch({
    arrived: () => void here(true).catch(error => console.warn('Falha ao notar o dono.', error)),
    stillHere: () => void here(false).catch(error => console.warn('Falha ao notar o dono.', error)),
  });
  return face => { visible = face; watch.sample(face, performance.now() / 1000); };
}
