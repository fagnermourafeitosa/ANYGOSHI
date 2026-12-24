type Store = { value(key: string): unknown; setValue(key: string, value: unknown): void };
type Kind = 'chat' | 'dev' | 'summary';
const voices = ['pocket', 'alex', 'dora', 'santa'] as const;
export type Settings = {
  offline: boolean; limit: number; wake: string; voice: typeof voices[number];
  interrupt: boolean; camera: boolean;
};
const defaults: Settings = { offline: false, limit: 50, wake: '', voice: 'pocket', interrupt: false, camera: true };
export function validate(value: Settings): Settings {
  const { offline, limit, wake, voice, interrupt, camera } = value;
  if (![offline, interrupt, camera].every(v => typeof v === 'boolean') ||
      !Number.isSafeInteger(limit) || limit < 0 || limit > 10000 ||
      typeof wake !== 'string' || wake.length > 40 || (wake.trim() && !/^[\p{L} ]+$/u.test(wake)) ||
      !voices.includes(voice)) throw Error('Ajustes inválidos.');
  return { offline, limit, wake: wake.trim(), voice, interrupt, camera };
}
export class LimitError extends Error {}
type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
export function createMeter(store: Store, defaultVoice: Settings['voice'] = 'pocket') {
  function settings(): Settings {
    const saved = { ...defaults, voice: defaultVoice, ...store.value('preferences') as Partial<Settings> };
    // A voice saved by an older version may be gone.
    return validate({ ...saved, voice: voices.includes(saved.voice) ? saved.voice : defaultVoice });
  }
  const day = () => new Date().toLocaleDateString('sv-SE');
  const empty = () => ({ date: day(), chat: 0, dev: 0, summary: 0, input: 0, output: 0, read: 0, write: 0 });
  function totals(date = day()) {
    return (store.value('usage:' + date) as ReturnType<typeof empty>) ?? empty();
  }
  function check() {
    const { offline, limit } = settings();
    const stats = totals();
    if (offline) throw new LimitError('Estou no modo local.');
    if (stats.chat + stats.dev + stats.summary >= limit) throw new LimitError('Cheguei ao limite de hoje.');
  }
  return {
    settings, totals, check,
    // Reserve before dispatch, even if the connection breaks after the server received the request.
    reserve(kind: Kind) {
      check();
      const stats = totals();
      stats[kind]++;
      store.setValue('usage:' + stats.date, stats);
      return (usage: Usage) => spend(usage, stats.date);
    },
    /** Tokens of a small helper call that does not count as one of the day's calls (the search check). */
    spend: (usage: Usage) => spend(usage),
  };
  function spend(usage: Usage, date = day()): void {
    const now = totals(date);
    now.input += usage.input_tokens;
    now.output += usage.output_tokens;
    now.read += usage.cache_read_input_tokens ?? 0;
    now.write += usage.cache_creation_input_tokens ?? 0;
    store.setValue('usage:' + date, now);
  }
}
export let meter: ReturnType<typeof createMeter>;
export function configureMeter(store: Store, voice?: Settings['voice']): void { meter = createMeter(store, voice); }

export function afterWake(text: string, wake: string): string | undefined {
  if (!wake) return text.replace(/^(?:amigosi|amigocê|anigoshi|anigoxi)(?=[,!?\s]|$)/i, 'Anygoshi');
  const clean = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const words = [...text.matchAll(/\p{L}+/gu)];
  const expected = clean(wake).split(/\s+/);
  // Whisper sometimes hears the product name with a Portuguese spelling.
  if (expected[0] === 'anygoshi' && /^(amigosi|amigoce|anigoshi|anigoxi)$/.test(clean(words[0]?.[0] ?? ''))) {
    expected[0] = clean(words[0][0]);
  }
  if (!expected.every((word, i) => clean(words[i]?.[0] ?? '') === word)) return;
  const last = words[expected.length - 1];
  return text.slice(last.index! + last[0].length).replace(/^[\s,.:!?–—-]+/, '');
}
