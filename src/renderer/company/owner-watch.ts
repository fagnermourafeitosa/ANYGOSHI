// Whether the owner is here, from the camera's face sightings. A face must stay
// a moment before it counts (a glance through the frame does not), and the
// owner is gone only after a while with no face, since people look away, lean
// back and stand up for a second all the time.

// Seen this long, with only short gaps, and the owner has arrived.
const arriveAfter = 1.2;
const gapAllowed = 0.6;
// No face for this long and the owner has left.
const leaveAfter = 90;
// While here, the main process is told this often.
const remindEvery = 30;

export interface OwnerWatchEvents {
  /** The owner came into view after being away (or for the first time). */
  arrived(): void;
  /** The owner is still here; called now and then. */
  stillHere(): void;
}

export class OwnerWatch {
  private here = false;
  private seenSince?: number;
  private lastSeen = -Infinity;
  private remindedAt = 0;

  constructor(private readonly events: OwnerWatchEvents) {}

  /** A camera sample at `now` seconds: whether a face is in view. */
  sample(face: boolean, now: number): void {
    if (face) {
      if (this.seenSince === undefined || now - this.lastSeen > gapAllowed) this.seenSince = now;
      this.lastSeen = now;
      if (!this.here && now - this.seenSince >= arriveAfter) {
        this.here = true;
        this.remindedAt = now;
        this.events.arrived();
      } else if (this.here && now - this.remindedAt >= remindEvery) {
        this.remindedAt = now;
        this.events.stillHere();
      }
    } else if (this.here && now - this.lastSeen >= leaveAfter) {
      this.here = false;
      this.seenSince = undefined;
    }
  }
}
