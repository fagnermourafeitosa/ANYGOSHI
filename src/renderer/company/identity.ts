// Telling the owner from others across frames. Each face in view is followed by its
// position and compared a few times before it settles as the owner or a stranger,
// so one bad frame never changes who Anygoshi thinks is there.
import { otherFace, sameFace, type Sight, type Who } from '../../company/who';
import type { SeenFace } from '../being';

interface Track {
  id: number;
  face: SeenFace;
  seen: number;
  scores: number[];
  checkedAt: number;
  checking: boolean;
  who: Who;
}

const forgetAfter = 1.2;
// Seconds between looks while unsure, and once settled.
const unsureEvery = 0.4;
const settledEvery = 6;
const looksKept = 6;
const looksForOwner = 2;
const looksForStranger = 5;
const nobodyAfter = 5;

export class Identity<F extends SeenFace> {
  private tracks: Track[] = [];
  private nextId = 0;
  private lastFace = -Infinity;
  private told?: Sight;

  /** The faces of one frame. Returns the one to look at, the owner before anyone else, and who it is. */
  update(faces: F[], now: number): { face?: F; who: Who } {
    this.tracks = this.tracks.filter(track => now - track.seen < forgetAfter);
    const free = new Set(this.tracks);
    const matched = [...faces].sort((a, b) => b.size - a.size).map(face => {
      let best: Track | undefined;
      let nearest = Infinity;
      for (const track of free) {
        const away = Math.hypot(track.face.x - face.x, track.face.y - face.y);
        if (away < nearest && away < Math.max(track.face.size, face.size) * 0.8) { best = track; nearest = away; }
      }
      if (best) free.delete(best);
      else this.tracks.push(best = { id: this.nextId++, face, seen: now, scores: [], checkedAt: -Infinity, checking: false, who: undefined });
      best.face = face;
      best.seen = now;
      return { face, track: best };
    });
    if (faces.length) this.lastFace = now;
    const chosen = matched.find(({ track }) => track.who === 'owner') ?? matched[0];
    return { face: chosen?.face, who: chosen?.track.who };
  }

  /** The faces of the last frame worth comparing now. */
  due(faces: F[], now: number): { id: number; face: F }[] {
    return this.tracks.flatMap(track => {
      const face = faces.find(candidate => candidate === track.face);
      const every = track.who ? settledEvery : unsureEvery;
      if (!face || track.checking || now - track.checkedAt < every) return [];
      track.checking = true;
      track.checkedAt = now;
      return [{ id: track.id, face }];
    });
  }

  /** The similarity of a compared face to the owner's, or undefined when the look failed. */
  score(id: number, value: number | undefined): void {
    const track = this.tracks.find(candidate => candidate.id === id);
    if (!track) return;
    track.checking = false;
    if (value === undefined) return;
    track.scores = [...track.scores, value].slice(-looksKept);
    const mean = track.scores.reduce((sum, score) => sum + score, 0) / track.scores.length;
    if (mean >= sameFace && track.scores.length >= looksForOwner) track.who = 'owner';
    // Turned away, the owner's own face scores as low as anyone's; a stranger's never
    // scores high, so one good look is enough not to take them for one.
    else if (mean < otherFace && Math.max(...track.scores) < sameFace && track.scores.length >= looksForStranger) track.who = 'stranger';
  }

  /** Who is in view, when it changed since last told. The owner among others is the owner. */
  news(now: number): Sight | undefined {
    const sight: Sight | undefined = this.tracks.some(track => track.who === 'owner') ? 'owner'
      : this.tracks.length && this.tracks.every(track => track.who === 'stranger') ? 'stranger'
        : !this.tracks.length && now - this.lastFace > nobodyAfter ? 'nobody' : undefined;
    if (!sight || sight === this.told) return undefined;
    return this.told = sight;
  }

  /** Starts over. Returns whether someone had been told to be there. */
  reset(): boolean {
    const someone = this.told === 'owner' || this.told === 'stranger';
    this.tracks = [];
    this.told = undefined;
    return someone;
  }
}
