// Company: who is there and the owner coming and going. The camera says whose face
// is in view; the main process keeps how long they were apart and decides when
// seeing them is a reunion. When it opens, Anygoshi asks who the owner is if it
// does not know, and otherwise greets the owner, a stranger or an empty room
// each in its own way. The camera is on only for that, and again when the owner
// asks to be looked at. While apart, the body shows that it misses them.
import type { Arrival, KnownOwner, Who } from '../../company/who';
import { setRecognizing } from '../camera';
import type { Display } from '../display';
import { Opening } from './opening';
import { OwnerWatch } from './owner-watch';

// After the body answers, a beat before speaking.
const speakAfterMs = 700;
// The question waits for the body to arrive, then for a free moment.
const askAfterMs = 2_500;
// A greeting that found no free moment for this long is no longer one.
const giveUpAfterMs = 20_000;
// Once it knows who is there, it still meets their eyes for a moment.
const restAfterMs = 3_000;

export interface Company {
  /** One camera sample: whether a face is in view, and whose. */
  sample(face: boolean, who: Who): void;
  /** The owner was just met or forgotten. */
  setKnown(known: KnownOwner): void;
  /** The owner asked to be looked at: sees who is there and greets again. */
  lookAgain(): void;
}

/** The camera, turned on to see who is there and off once that is known. */
export interface Gaze {
  look(): void;
  rest(afterMs?: number): void;
}

// A greeting uses local speech only.
export function bindCompany(display: Display, known: KnownOwner, speakFirst: (arrival: Arrival) => boolean, gaze: Gaze): Company {
  window.anygoshi.onLonging(level => display.setLonging(level));
  const opening = new Opening(known);
  // When each greeting was first due; the body answers only then.
  const dueAt = new Map<Arrival, number>();
  let recognizes = known.face && known.available;
  setRecognizing(recognizes);

  function greet(arrival: Arrival): void {
    const now = performance.now();
    const due = dueAt.get(arrival);
    if (due === undefined) {
      dueAt.set(arrival, now);
      if (arrival === 'owner' || arrival === 'someone') void welcome();
      else if (arrival === 'stranger') display.react('stranger_seen');
      else if (arrival === 'nobody') display.react('nobody_here');
      return;
    }
    if (now - due < speakAfterMs) return;
    if (speakFirst(arrival) || now - due > giveUpAfterMs) {
      opening.done(arrival);
      gaze.rest(restAfterMs);
    }
  }

  async function welcome(): Promise<void> {
    const reunion = await window.anygoshi.ownerHere();
    if (!display.focused) display.meetOwner(reunion?.longing ?? 0);
  }

  // Later on, coming back after a real absence is a reunion.
  async function here(arrived: boolean): Promise<void> {
    if (!opening.greetedOwner && !opening.mustAsk) return;
    const reunion = await window.anygoshi.ownerHere();
    if (!arrived || !reunion || opening.mustAsk || display.focused) return;
    display.meetOwner(reunion.longing);
    setTimeout(() => speakFirst(recognizes ? 'owner' : 'someone'), speakAfterMs);
  }

  const noticed = (error: unknown) => console.warn('Falha ao notar o dono.', error);
  const watch = new OwnerWatch({
    arrived: () => void here(true).catch(noticed),
    stillHere: () => void here(false).catch(noticed),
  });

  // Asking does not depend on the camera: without it, at least the name is kept.
  let asked = false;
  const asking = setInterval(() => {
    if (opening.mustAsk && !asked) asked = speakFirst('introduce');
    if (asked) gaze.rest(restAfterMs);
    if (asked || !opening.mustAsk) clearInterval(asking);
  }, askAfterMs);
  gaze.look();

  return {
    sample(face, who) {
      const now = performance.now() / 1000;
      watch.sample(recognizes ? who === 'owner' : face, now);
      const arrival = opening.sample(face, who, now);
      if (arrival) greet(arrival);
    },
    setKnown(next) {
      // Just introduced, they need no greeting.
      if (next.face && !recognizes) {
        opening.done('owner');
        gaze.rest();
      }
      recognizes = next.face && next.available;
      opening.setKnown(next);
      setRecognizing(recognizes);
    },
    lookAgain() {
      opening.restart();
      dueAt.clear();
      gaze.look();
    },
  };
}
