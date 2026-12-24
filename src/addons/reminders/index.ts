// Reminders: "let me know in so many minutes" or "on Friday at ten", with what
// to say then. Any number at a time, kept in the long memory, so closing the app
// loses none: one whose time passed meanwhile is said as soon as someone is
// there to hear it. All understood locally, with no call to Claude.
import type { Addon, AddonHost, AddonModule, Heard, Words } from '../addon';
import { daysTo, findWhen, flatten, sayWhen } from '../when';
import { distance, sayDuration } from '../words';

export interface Reminder {
  /** When to say it, in ms since the epoch. */
  at: number;
  /** What to say, in the owner's words; may be empty. */
  message: string;
  /** How long it was set for, when it was a time from now: a timer. */
  totalMs?: number;
}

/** What the screen shows: the next one, when it is near. */
export type RemindersState = Reminder;

const maxReminders = 50;
/** Checked at least this often: a sleeping Mac stops its timers. */
const checkMs = 20_000;
/** Nobody there to hear it: tried again soon. */
const retryMs = 3_000;
const lateMs = 90_000;
const nearMs = 60 * 60_000;
/** How long an answer to its own question is waited for. */
const askingMs = 60_000;

const thing = String.raw`(?:timer|temporizador|alarme|cronometro|lembretes?|avisos?)`;
const named = new RegExp(String.raw`\b${thing}\b`);
const timers = /\b(?:timer|temporizador|cronometro)\b/;
const calls = String.raw`(?:lembra|lembre|lembrar|avisa|avise|avisar|chama|chame|chamar|acorda|acorde|acordar)`;
const opening = String.raw`^(?:(?:ei|oi|olha|entao|e|por favor|voce|pode|poderia|consegue|quero que|preciso que|anygoshi|ai)\s+)*`;
const asks = new RegExp(String.raw`\bme\s+${calls}\b|\b${calls}[\s-]me\b|${opening}${calls}\b`);
const sets = new RegExp(String.raw`\b(?:coloc|cri|marc|bot|p[oõ]e|poe|ponh|program|faz|fac|quero|abr|inici|comec|lig|ativ|adicion|anot|agend)\w*\b.*\b${thing}\b|^(?:um |uma |o |mais um |outro )?${thing}\b`);
const stops = new RegExp(String.raw`\b(?:par\w*|cancel\w*|deslig\w*|tir\w*|apag\w*|remov\w*|esquec\w*|esquic\w*)\b.*\b${thing}\b|\b${thing}\b.*\b(?:cancel\w*|deslig\w*)\b`);
const unneeded = /\bnao precisa(?: mais)? me (?:lembrar|avisar|chamar|acordar)\b/;
const restarts = new RegExp(String.raw`\b(?:reinici\w*|recomec\w*|reset\w*|zer\w*|de novo)\b.*\b${thing}\b|\b${thing}\b.*\b(?:reinici\w*|recomec\w*|de novo)\b`);
const lists = /\b(?:quais|qual|que|quantos|mostr\w*|list\w*|diz|diga|fal\w*|ver|tem|tenho|existe\w*)\b.*\b(?:lembretes?|avisos|alarmes?|timers?)\b|\bo que (?:que )?(?:voce |vc )?(?:tem|vai|precisa|ficou de)\b.*\bme (?:lembrar|avisar)\b|^(?:os |meus |os meus )?lembretes$/;
const repeats = /\b(?:tod[oa]s?(?: os| as| o| a)? (?:dias?|semanas?|mes|meses|anos?|manhas?|noites?|tardes?|horas?|segundas?|tercas?|quartas?|quintas?|sextas?|sabados?|domingos?)|a cada|diariamente|semanalmente)\b/;

// What is left around the message once the request and the moment are out.
const request = new RegExp(String.raw`^.*?(?:\bme\s+${calls}\b|\b${calls}(?:[\s-]me)?\b|\b${thing}\b)`);
const leading = /^(?:[\s,.:;!?-]|(?:de novo|por favor|pra mim|para mim|pra|para|pro|de|do|da|dos|das|que|sobre|e|eu|quando for|for)(?![\p{L}\p{N}]))+/u;
const trailing = /(?:[\s,.:;!?-]|(?<![\p{L}\p{N}])(?:por favor|pra mim|para mim|de|do|da|pra|para|que|e|ai|tá|ta|ok|beleza))+$/u;

/** What to say then, from the owner's words without the moment. */
export function messageIn(rest: string): string {
  const flat = flatten(rest);
  const start = request.exec(flat)?.[0].length ?? 0;
  // "Amanhã às 10 ligar pro banco, me lembra": the message came first.
  const after = rest.slice(start);
  const said = after.replace(leading, '').replace(trailing, '');
  const body = said || named.test(flat) ? said : rest.slice(0, start).replace(/(?:\bme\s+)?\S+$/i, '');
  return body.replace(leading, '').replace(trailing, '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

const mine: Record<string, string> = { meu: 'seu', minha: 'sua', meus: 'seus', minhas: 'suas', mim: 'você', comigo: 'com você' };
/** The owner's words said back to them. */
const toOwner = (message: string) => message.replace(/\p{L}+/gu, word => mine[word.toLowerCase()] ?? word);

const label = (item: Reminder, now: Date) => {
  const left = item.at - now.getTime();
  const when = item.totalMs && left < nearMs ? `em ${sayDuration(Math.max(1_000, left < 60_000 ? left : Math.round(left / 60_000) * 60_000))}` : sayWhen(item.at, now);
  return item.message ? `${when}, ${toOwner(item.message)}` : `${when}, um aviso`;
};

const skipped = new Set(['para', 'pra', 'pro', 'com', 'que', 'uma', 'meu', 'minha', 'dos', 'das']);
const keywords = (text: string) => flatten(text).split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2 && !skipped.has(word));

export const reminders: AddonModule = {
  name: 'reminders',
  can: 'Reminds the owner out loud, once, after some time or at a date and hour, with a message; also lists and cancels reminders. There is no calendar or agenda: whatever they want put down for a day or an hour is a reminder too, so set it with the command and say you will remind them, and the same to take one away. Work out the day and hour from what they said. Wording: "me avisa em <duration> para <message>", "me lembra <day> às <hour> de <message>" with the day as "hoje", "amanhã", a weekday or "dia <number> de <month>" and the hour with "da manhã", "da tarde" or "da noite", "quais são os lembretes", "cancela o lembrete de <message>", "cancela todos os lembretes".',
  create(host: AddonHost): Addon {
    const stored = host.load<unknown>('items');
    let items: Reminder[] = (Array.isArray(stored) ? stored : []).filter((item): item is Reminder =>
      typeof item?.at === 'number' && Number.isFinite(item.at) && typeof item.message === 'string');
    let lastTimer: { totalMs: number; message: string } | undefined;
    let asking: { what: 'when'; message: string; until: number } | { what: 'which'; until: number } | undefined;
    let handle: ReturnType<typeof setTimeout> | undefined;

    function keep(next: Reminder[]): void {
      items = next.sort((a, b) => a.at - b.at);
      host.save('items', items);
      host.changed();
      schedule();
    }

    function schedule(): void {
      clearTimeout(handle);
      if (!items.length) return;
      const left = items[0].at - Date.now();
      handle = setTimeout(ring, left <= 0 ? retryMs : Math.min(left, checkMs));
      // Waiting for a reminder never keeps the app open.
      handle.unref?.();
    }

    function ring(): void {
      const now = new Date();
      const due = items.filter(item => item.at <= now.getTime());
      if (!due.length || !host.present()) {
        // One may just have come near enough to show.
        host.changed();
        return schedule();
      }
      keep(items.filter(item => item.at > now.getTime()));
      for (const { at, message, totalMs } of due) {
        const what = toOwner(message);
        if (now.getTime() - at > lateMs) host.say(`Era para eu te ${what ? 'lembrar' : 'avisar'} ${sayWhen(at, now)}${what ? `: ${what}` : ''}.`);
        else if (totalMs) host.say(what ? `Ó, deu o tempo: ${what}.` : 'Deu o tempo!');
        else host.say(what ? `Ó, está na hora: ${what}.` : `Ó, você pediu para eu te chamar agora.`);
      }
    }

    function add(item: Reminder): Heard {
      const now = new Date();
      if (item.at <= now.getTime()) return { say: 'Esse horário já passou.', missed: true };
      if (items.length >= maxReminders) return { say: 'Já tenho lembretes demais. Cancela algum primeiro.', missed: true };
      if (item.totalMs) lastTimer = { totalMs: item.totalMs, message: item.message };
      keep([...items, item]);
      const today = daysTo(new Date(item.at), now) === 0;
      if (item.totalMs) return { say: `Combinado, te aviso em ${sayDuration(item.totalMs)}.` };
      return { say: `Combinado, ${today ? 'hoje ' : ''}${sayWhen(item.at, now)}${item.message ? `: ${toOwner(item.message)}` : ''}.` };
    }

    function list(): string {
      const now = new Date();
      if (!items.length) return 'Não tem nada marcado.';
      const shown = items.slice(0, 5).map(item => label(item, now)).join('; ');
      const more = items.length > 5 ? `; e mais ${items.length - 5}` : '';
      return items.length === 1 ? `Só um: ${shown}.` : `São ${items.length}: ${shown}${more}.`;
    }

    /** The reminders the words point at: by what they say, by the hour, or by kind. */
    function pointedAt(words: Words): { found: Reminder[]; specific: boolean } {
      const when = findWhen(words.text, new Date());
      const rest = when?.rest ?? words.text;
      const about = keywords(messageIn(rest).replace(/\b(?:mais|todos?|todas?)\b/gi, ''));
      if (about.length) {
        const score = (item: Reminder) => {
          const kept = keywords(item.message);
          return about.filter(word => kept.some(other => distance(word, other) <= (word.length > 5 ? 2 : word.length > 3 ? 1 : 0))).length;
        };
        const best = Math.max(0, ...items.map(score));
        if (best) return { found: items.filter(item => score(item) === best), specific: true };
      }
      if (when && !when.inMs) {
        const time = new Date(when.at);
        const same = (item: Reminder) => {
          const other = new Date(item.at);
          return other.getHours() % 12 === time.getHours() % 12 && other.getMinutes() === time.getMinutes();
        };
        return { found: items.filter(same), specific: true };
      }
      if (about.length) return { found: [], specific: true };
      const kind = timers.test(words.plain) ? items.filter(item => item.totalMs) : items;
      return { found: kind, specific: false };
    }

    function cancel(words: Words): Heard {
      asking = undefined;
      if (!items.length) return { say: 'Não tem nada marcado.', missed: true };
      if (/\b(?:tod[oa]s|tudo)\b/.test(words.plain)) {
        const count = items.length;
        keep([]);
        return { say: count === 1 ? 'Cancelado.' : `Cancelei os ${count}.` };
      }
      const { found, specific } = pointedAt(words);
      if (found.length === 1) {
        const [gone] = found;
        keep(items.filter(item => item !== gone));
        return { say: gone.message ? `Cancelado: ${toOwner(gone.message)}.` : 'Cancelado.' };
      }
      if (!found.length) return { say: specific ? 'Não achei esse lembrete.' : 'Não tem timer marcado.', missed: true };
      asking = { what: 'which', until: Date.now() + askingMs };
      return { say: `Qual deles? ${list()}`, missed: true };
    }

    schedule();

    return {
      hear(words: Words): Heard | undefined {
        const { plain, text } = words;
        const now = new Date();
        const flat = flatten(text);
        const pending = asking && asking.until > Date.now() ? asking : undefined;
        asking = undefined;
        if (/\bfotos?\b/.test(plain) && !asks.test(flat)) return undefined;

        const names = named.test(plain);
        const when = findWhen(text, now, names);
        // With a moment in it, "para" is what it is for, not stopping it; "cancela" always cancels.
        if (unneeded.test(plain) || (stops.test(plain) && (!when || /^(?:\S+\s+){0,3}(?:cancel|deslig|apag|remov|esquec|esquic)/.test(plain)))) return cancel(words);
        if (restarts.test(plain)) {
          if (!lastTimer) return { say: 'Não tem timer pra reiniciar.', missed: true };
          const { totalMs, message } = lastTimer;
          items = items.filter(item => item.totalMs !== totalMs || item.message !== message);
          add({ at: Date.now() + totalMs, totalMs, message });
          return { say: `Timer reiniciado: ${sayDuration(totalMs)}.` };
        }
        if (!when && lists.test(plain)) return { say: list(), tells: true };

        if (asks.test(flat) || sets.test(plain)) {
          if (repeats.test(plain)) return { say: 'Ainda não sei repetir lembrete, só avisar uma vez.', missed: true };
          if (when) {
            if (when.inMs !== undefined && when.inMs < 1_000) return undefined;
            return add({ at: when.at, message: messageIn(when.rest), ...when.inMs ? { totalMs: when.inMs } : {} });
          }
          // Something to do and no moment: it asks. Anything else ("me lembra quem foi…") is for Claude.
          const message = messageIn(text);
          if (/\b(?:lembr\w*|avis\w*)\b.*?\b(?:de|pra|para)\s+(?:\p{L}+\s+)?\p{L}+[aeio]r\b/u.test(flat) || (names && sets.test(plain) && !message)) {
            asking = { what: 'when', message, until: Date.now() + askingMs };
            return { say: 'Quando?', missed: true };
          }
          return undefined;
        }
        if (pending?.what === 'when') {
          const answer = when ?? findWhen(text, now, true);
          if (answer) return add({ at: answer.at, message: pending.message || messageIn(answer.rest), ...answer.inMs ? { totalMs: answer.inMs } : {} });
        }
        if (pending?.what === 'which') {
          const { found, specific } = pointedAt(words);
          if ((specific && found.length === 1) || /\b(?:tod[oa]s|tudo)\b/.test(plain)) return cancel(words);
        }
        return undefined;
      },
      note() {
        if (!items.length) return undefined;
        const now = new Date();
        return `[reminders set: ${items.slice(0, 5).map(item => `"${item.message || 'no message'}" ${sayWhen(item.at, now)}`).join('; ')}${items.length > 5 ? `; and ${items.length - 5} more` : ''}]`;
      },
      state(): RemindersState | undefined {
        const next = items[0];
        return next && (next.totalMs || next.at - Date.now() < nearMs) ? next : undefined;
      },
    };
  },
};
