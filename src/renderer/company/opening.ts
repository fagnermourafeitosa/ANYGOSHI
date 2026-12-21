// How Anygoshi greets when it opens: the owner, someone it does not know, or nobody.
// It decides from what the camera shows, and only counts time with the camera on.
import type { Arrival, KnownOwner, Who } from '../../company/who';

const nobodyAfter = 8;
const unsureAfter = 10;
const someoneAfter = 1.2;

export class Opening {
  private said = new Set<Arrival>();
  private empty = 0;
  private unsettled = 0;
  private last?: number;

  constructor(private known: KnownOwner) {}

  /** The owner was just met or forgotten. */
  setKnown(known: KnownOwner): void {
    this.known = known;
  }

  /** It has to ask who the owner is: no name yet, or a name whose face can still be kept. */
  get mustAsk(): boolean {
    return !this.known.name || this.known.available && !this.known.face;
  }

  /** One camera sample; returns how to greet, until `done` says it was. */
  sample(face: boolean, who: Who, now: number): Arrival | undefined {
    const dt = Math.min(0.5, now - (this.last ?? now));
    this.last = now;
    this.empty = face ? 0 : this.empty + dt;
    this.unsettled = face && !who ? this.unsettled + dt : 0;
    if (this.mustAsk || this.greetedOwner) return undefined;
    if (!this.known.face) return this.unsettled >= someoneAfter ? 'someone' : undefined;
    if (who === 'owner') return 'owner';
    if (this.said.has('stranger') || this.said.has('unsure')) return undefined;
    if (who === 'stranger') return 'stranger';
    if (this.unsettled >= unsureAfter) return 'unsure';
    return this.empty >= nobodyAfter && !this.said.has('nobody') ? 'nobody' : undefined;
  }

  done(arrival: Arrival): void {
    this.said.add(arrival);
  }

  /** Looks again as if it had just opened. */
  restart(): void {
    this.said.clear();
    this.empty = this.unsettled = 0;
    this.last = undefined;
  }

  get greetedOwner(): boolean {
    return this.said.has('owner') || this.said.has('someone');
  }
}
