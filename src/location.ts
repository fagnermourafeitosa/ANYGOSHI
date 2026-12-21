// Where Anygoshi is: asked of the device that is its body (a tablet's browser)
// and, failing that, of the Mac, which is close by. Kept in memory for a while,
// never written down, and rounded to about a kilometer before anything uses it.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface Place { latitude: number; longitude: number }
/** What a screen answers: where it is, that it is asking the owner first, or that it cannot tell. */
export type PlaceAnswer = Place | 'asking' | 'unavailable';

const freshMs = 30 * 60_000;
/** How long a question to the owner is worth waiting for before saying so. */
const patienceMs = 12_000;
/** A screen that says nothing for this long is not going to. */
const screenMs = 5_000;

const round = (value: number) => Math.round(value * 100) / 100;

export function validPlace(value: unknown): Place | undefined {
  const { latitude, longitude } = (value ?? {}) as Partial<Place>;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return undefined;
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return undefined;
  return { latitude: round(latitude), longitude: round(longitude) };
}

/** Asks the Mac, through the helper app that macOS knows by name. */
export async function macPlace(helper: string): Promise<Place | undefined> {
  if (process.platform !== 'darwin') return undefined;
  const folder = await mkdtemp(join(tmpdir(), 'anygoshi-where-'));
  try {
    const out = join(folder, 'out');
    // Opened as an app, so the permission is its own and not the terminal's.
    await new Promise<void>((resolve, reject) => {
      execFile('/usr/bin/open', ['-W', '-n', '-g', '--stdout', out, helper], { timeout: 70_000 }, error => error ? reject(error) : resolve());
    });
    const [latitude, longitude] = (await readFile(out, 'utf8')).trim().split(' ').map(Number);
    return validPlace({ latitude, longitude });
  } catch (error) {
    console.warn('O Mac não disse onde está.', error);
    return undefined;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export function createLocator(io: { askScreen?: () => boolean; mac: () => Promise<Place | undefined>; patienceMs?: number; screenMs?: number }) {
  let last: { place: Place; at: number } | undefined;
  let looking: Promise<Place | undefined> | undefined;
  let answered: ((answer: PlaceAnswer) => void) | undefined;

  const keep = (place: Place | undefined) => {
    if (place) last = { place, at: Date.now() };
    return place;
  };

  function screen(): Promise<Place | undefined> {
    if (!io.askScreen?.()) return Promise.resolve(undefined);
    return new Promise(resolve => {
      let timer: ReturnType<typeof setTimeout> = setTimeout(() => done(), io.screenMs ?? screenMs);
      function done(place?: Place): void {
        clearTimeout(timer);
        answered = undefined;
        resolve(place);
      }
      answered = answer => {
        if (answer === 'unavailable') return done();
        if (answer !== 'asking') return done(answer);
        clearTimeout(timer);
        timer = setTimeout(() => done(), 60_000);
      };
    });
  }

  return {
    /** Where it is, or undefined when that is not known in time. A later answer serves the next question. */
    async locate(): Promise<Place | undefined> {
      if (last && Date.now() - last.at < freshMs) return last.place;
      looking ??= screen().then(async place => keep(place ?? await io.mac())).finally(() => { looking = undefined; });
      let timer: ReturnType<typeof setTimeout> | undefined;
      const patience = new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), io.patienceMs ?? patienceMs); });
      try {
        return await Promise.race([looking, patience]);
      } finally {
        clearTimeout(timer);
      }
    },
    /** An answer from the screen. */
    answer(value: unknown): void {
      if (value === 'asking' || value === 'unavailable') return answered?.(value);
      const place = validPlace(value);
      if (!place) throw new Error('Localização inválida.');
      if (answered) answered(place);
      else keep(place);
    },
  };
}
