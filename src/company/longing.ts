// Missing the owner. Anygoshi's need for company grows while it does not see
// them, slowly, over hours and days, and is met the moment they are back. It
// is kept through the last time they were together, saved in the long memory,
// so it goes on growing with the app closed. It never turns into a grudge: the
// wish to be with the owner always weighs more than the time apart.

const hour = 3_600_000;
// The longing reaches about two thirds of its fullest in this many hours.
const growHours = 20;

/**
 * How much Anygoshi misses the owner, from 0 to 1, after `awayMs` apart.
 * Fonder of them (`close`, its resting closeness, -1 to 1), it misses them more.
 */
export function longing(awayMs: number, close: number): number {
  const grown = 1 - Math.exp(-Math.max(0, awayMs) / hour / growHours);
  const fondness = 0.7 + 0.6 * Math.max(0, close);
  return Math.min(1, grown * fondness);
}

/** How long they were apart, in words for Claude. */
export function describeAbsence(awayMs: number): string {
  const minutes = Math.round(awayMs / 60_000);
  if (minutes < 90) return `${minutes} minutes`;
  const hours = Math.round(awayMs / hour);
  if (hours < 36) return `${hours} hours`;
  return `${Math.round(awayMs / (24 * hour))} days`;
}

/** How the longing feels, in words for Claude. */
export function describeLonging(level: number): string {
  if (level < 0.12) return 'you hardly felt the time go by';
  if (level < 0.35) return 'you missed them a little';
  if (level < 0.7) return 'you missed them';
  return 'you missed them a lot and felt lonely without them';
}
