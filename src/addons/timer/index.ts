// The timer: "let me know in so many minutes", with what to say then. Set,
// stopped and restarted by voice, all understood locally, with no call to
// Claude. One timer at a time: a new one replaces the one running.
import type { Addon, AddonHost, AddonModule, Heard, Words } from '../addon';
import { duration, sayDuration } from '../words';

export interface TimerState {
  /** When it rings, in ms since the epoch. */
  endsAt: number;
  /** How long it was set for. */
  totalMs: number;
  /** What to say when it rings; may be empty. */
  message: string;
}

const thing = String.raw`(?:timer|temporizador|alarme|cronometro|lembrete|aviso)`;
const asks = new RegExp(String.raw`\b(?:avis\w*|lembr\w*|chama\w*)\b.*\b(?:em|daqui a|daqui|dentro de|depois de)\s+(?:\d|meia)`);
const named = new RegExp(String.raw`\b${thing}\b`);
const stops = new RegExp(String.raw`\b(?:par\w*|cancel\w*|deslig\w*|tir\w*|apag\w*|esquec\w*|esquic\w*)\b.*\b${thing}\b|\b${thing}\b.*\b(?:par\w*|cancel\w*|deslig\w*)\b`);
const restarts = new RegExp(String.raw`\b(?:reinici\w*|recomec\w*|reset\w*|zer\w*|de novo)\b.*\b${thing}\b|\b${thing}\b.*\b(?:reinici\w*|recomec\w*|de novo)\b`);

// Joining words left at the edges of the message.
const edges = /^(?:\s|,|:|pra|para|pro|de|da|do|que|sobre|me|e)+|(?:\s|,|\.|!|\?|por favor)+$/gi;

/** What to say when it rings, taken from the owner's own words. */
function message(text: string): string {
  // After the duration: "em 10 minutos pra tirar o bolo".
  const after = /(?:meia hora|segundos?|minutos?|min|horas?|meia)\b(?:\s+e\s+(?:meia|\d+\s+\S+))?(.*)$/i.exec(text)?.[1] ?? '';
  const cleanAfter = after.replace(edges, '').trim();
  if (cleanAfter) return cleanAfter;
  // Before it: "me lembra de ligar pra fulano em 10 minutos".
  const before = /\b(?:avis\S*|lembr\S*|chama\S*)\s+(.*?)\s+(?:em|daqui a|daqui|dentro de|depois de)\s+(?:\d|uma?|meia|dois|duas|tr|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|quarenta|cinquenta)/i.exec(text)?.[1] ?? '';
  return before.replace(edges, '').trim();
}

export const timer: AddonModule = {
  name: 'timer',
  can: 'Lets the owner know when a time has passed, with a message; one timer at a time. Wording: "me avisa em <duration> para <message>", "para o timer", "reinicia o timer".',
  create(host: AddonHost): Addon {
    let running: (TimerState & { handle: ReturnType<typeof setTimeout> }) | undefined;
    let last: Omit<TimerState, 'endsAt'> | undefined;

    function start(totalMs: number, text: string): void {
      stop();
      const endsAt = Date.now() + totalMs;
      const handle = setTimeout(() => {
        running = undefined;
        host.changed();
        host.say(text ? `Ó, deu o tempo: ${text}.` : 'Deu o tempo!');
      }, totalMs);
      running = { endsAt, totalMs, message: text, handle };
      last = { totalMs, message: text };
      host.changed();
    }

    function stop(): boolean {
      if (!running) return false;
      clearTimeout(running.handle);
      running = undefined;
      host.changed();
      return true;
    }

    return {
      hear(words: Words): Heard | undefined {
        const { plain, text } = words;
        const found = duration(plain);
        // With a time in it, "para" is what the timer is for, not stopping it.
        if (stops.test(plain) && !found) return stop() ? { say: 'Cancelado.' } : { say: 'Não tem nada marcado.', missed: true };
        if (restarts.test(plain)) {
          if (!last) return { say: 'Não tem timer pra reiniciar.', missed: true };
          start(last.totalMs, last.message);
          return { say: `Timer reiniciado: ${sayDuration(last.totalMs)}.` };
        }
        if (!asks.test(plain) && !named.test(plain)) return undefined;
        if (!found || found.ms < 1_000) return undefined;
        const text_ = message(text);
        start(found.ms, text_);
        return { say: `Combinado, te aviso em ${sayDuration(found.ms)}.` };
      },
      note: () => running && `[timer running: rings in ${sayDuration(Math.max(1_000, running.endsAt - Date.now()))}${running.message ? `, for "${running.message}"` : ''}]`,
      state(): TimerState | undefined {
        return running && { endsAt: running.endsAt, totalMs: running.totalMs, message: running.message };
      },
    };
  },
};
