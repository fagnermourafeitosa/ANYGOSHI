// The pomodoro: cycles of focus and rest. While focusing, Anygoshi answers
// nothing and calls no one: the only words it takes are the ones that close the
// pomodoro. Between cycles it rests too, and talks as usual. Each focus that
// ends is a tomato; the tomatoes of the day stay on screen. All understood
// locally, with no call to Claude.
import type { Addon, AddonHost, AddonModule, Heard, Words } from '../addon';
import { asksAbout, duration, hasWord, sayDuration } from '../words';

export type PomodoroPhase = 'focus' | 'break' | 'long-break';

export interface PomodoroState {
  phase: PomodoroPhase;
  /** When this phase ends, in ms since the epoch. */
  endsAt: number;
  /** How long this phase lasts. */
  totalMs: number;
  /** Tomatoes done today. */
  done: number;
  /** Tomatoes until the long break. */
  untilLong: number;
}

const minute = 60_000;
const focusMs = 25 * minute;
const breakMs = 5 * minute;
const longBreakMs = 15 * minute;
// A long break after this many tomatoes.
const longEvery = 4;

// The transcriber often mishears the word, so a near miss counts.
const opens = (plain: string) => hasWord(plain, 'pomodoro');
const closes = (plain: string) => /\b(?:fech\w*|encerr\w*|termin\w*|cancel\w*|finaliz\w*)\b/.test(plain)
  || (/\b(?:par\w*|deslig\w*)\b/.test(plain) && opens(plain));

const today = () => new Date().toDateString();

export const pomodoro: AddonModule = {
  name: 'pomodoro',
  can: 'Cycles of focus and rest, drawn as a ring around you: 25 minutes of focus unless they give a length, then a break. While they focus you answer nothing else. Wording: "pomodoro", "pomodoro de <duration>", "fecha o pomodoro".',
  create(host: AddonHost): Addon {
    let state: PomodoroState | undefined;
    let handle: ReturnType<typeof setTimeout> | undefined;
    let focusLength = focusMs;

    // Tomatoes are counted per day, and survive closing the app.
    const kept = host.load<{ day: string; done: number }>('tomatoes');
    let done = kept?.day === today() ? kept.done : 0;
    const count = () => {
      const day = today();
      if (host.load<{ day: string }>('tomatoes')?.day !== day) done = 0;
      done += 1;
      host.save('tomatoes', { day, done });
    };

    function enter(phase: PomodoroPhase, totalMs: number): void {
      clearTimeout(handle);
      state = {
        phase,
        endsAt: Date.now() + totalMs,
        totalMs,
        done,
        untilLong: longEvery - (done % longEvery),
      };
      handle = setTimeout(next, totalMs);
      host.changed();
    }

    function next(): void {
      if (!state) return;
      if (state.phase === 'focus') {
        count();
        const long = done % longEvery === 0;
        enter(long ? 'long-break' : 'break', long ? longBreakMs : breakMs);
        host.say(`Tomate feito! ${done} hoje. Pausa de ${sayDuration(state.totalMs)}.`);
      } else {
        enter('focus', focusLength);
        host.say(`Fim da pausa. Foco de ${sayDuration(focusLength)}.`);
      }
    }

    function close(): string {
      clearTimeout(handle);
      handle = undefined;
      state = undefined;
      host.changed();
      return done ? `Pomodoro fechado. ${done} ${done === 1 ? 'tomate' : 'tomates'} hoje.` : 'Pomodoro fechado.';
    }

    return {
      hear(words: Words): Heard | undefined {
        const { plain } = words;
        if (state) {
          if (closes(plain)) return { say: close() };
          // Focusing, nothing else is answered.
          return state.phase === 'focus' ? { say: '' } : undefined;
        }
        if (!opens(plain) || closes(plain) || asksAbout(plain)) return undefined;
        const asked = duration(plain);
        focusLength = asked && asked.ms >= minute ? asked.ms : focusMs;
        enter('focus', focusLength);
        return { say: `Pomodoro aberto. Foco de ${sayDuration(focusLength)}.` };
      },
      holding(): boolean {
        return state?.phase === 'focus';
      },
      state(): PomodoroState | undefined {
        return state && { ...state, done };
      },
    };
  },
};
