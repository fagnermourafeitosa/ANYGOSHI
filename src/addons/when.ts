// When something is to happen, in the owner's words: "em 15 minutos", "amanhã
// às 10", "sexta às 3 da tarde", "dia 25 ao meio-dia". Also says a moment back
// in Portuguese. It works on the words as transcribed, so what is left once the
// moment is taken out can be said back with its accents.
const numbers = ['zero', 'uma?', 'dois|duas', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', '[qc]u?atorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const tens = ['vinte', 'trinta', 'quarenta', 'cinquenta'];
const small = numbers.join('|');
const N = String.raw`(?:\d{1,3}|(?:${tens.join('|')})(?: e (?:${small}))?|${small})`;
const weekdays = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const months = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const minuteMs = 60_000;
const units: [RegExp, number][] = [[/^s/, 1_000], [/^m/, minuteMs], [/^h/, 60 * minuteMs], [/^d/, 24 * 60 * minuteMs], [/^sem/, 7 * 24 * 60 * minuteMs]];
const unitMs = (unit: string) => (/^sem/.test(unit) ? units[4] : units.find(([test]) => test.test(unit))!)[1];

/** Lower case without accents, each letter in its place, so positions match the original. */
export function flatten(text: string): string {
  return [...text].map(letter => {
    const base = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return base.length === letter.length ? base : letter;
  }).join('');
}

function value(words: string): number {
  if (/^\d+$/.test(words)) return Number(words);
  const [first, rest] = words.split(' e ');
  const ten = tens.indexOf(first);
  if (ten >= 0) return 20 + ten * 10 + (rest ? value(rest) : 0);
  return numbers.findIndex(word => new RegExp(`^(?:${word})$`).test(first));
}

export interface When {
  at: number;
  /** Set when it was said as a time from now. */
  inMs?: number;
  /** The words without the moment. */
  rest: string;
}

const span = String.raw`(?:(${N})\s*(segundos?|seg|minutos?|mins?|horas?|h|dias?|semanas?)\b(?:\s+e\s+(meia|${N})(?:\s+(minutos?|mins?|segundos?|seg))?\b)?|(meia hora))`;
const fromNow = new RegExp(String.raw`\b(?:em|daqui(?:\s+(?:a|ha|uns|umas))?|dentro de|depois de)\s+${span}`);
const anySpan = new RegExp(String.raw`\b${span}`);

function takeSpan(match: RegExpExecArray): number {
  if (match[5]) return 30 * minuteMs;
  const unit = unitMs(match[2]);
  const more = !match[3] ? 0 : match[3] === 'meia' ? unit / 2 : value(match[3]) * (match[4] ? unitMs(match[4]) : minuteMs);
  return value(match[1]) * unit + more;
}

const part = String.raw`(?:\s+(?:da|de|a)\s+(manha|tarde|noite|madrugada)\b)?`;
const spoken = new RegExp(String.raw`\b(?:(a|as|pelas?|umas|para as|pras?|ate as)\s+)(${N})\b(?!\s*/)(\s*(?:horas?|hs?)\b)?(?:\s*(?::|\s+e\s+)\s*(meia|${N})\b(?:\s*minutos?)?)?${part}`);
const written = new RegExp(String.raw`\b(?:(?:a|as|pelas?)\s+)?(\d{1,2})(?::|\s?h\s?)(\d{2})?\b(?:\s*(?:hs?|horas?)\b)?${part}`);
const middle = /\b(?:(?:a|ao|as)\s+)?(meio[\s-]dia|meia[\s-]noite)(\s+e\s+meia)?\b/;
const looseParts = /\b(?:de|da|a|pela|na|no|hoje a|esta|essa)\s+(manha|tarde|noite|madrugada)\b/;
const day = new RegExp(String.raw`\b(?:(?:em|n[oa]|nesta|nessa|esta|essa|pra|para)\s+)?(?:(hoje)|(depois de amanha)|(amanha)|(?<!\bde )(${weekdays.join('|')})(?:[\s-]feira)?(?!\s+vez)(?:\s+que vem)?|(?:o )?dia\s+(${N}|primeiro)(?:(?:\s+de\s+|/)(${months.join('|')}|\d{1,2}))?|(\d{1,2})/(\d{1,2}))\b`);
/** The hour meant when only a part of the day is said. */
const usual: Record<string, number> = { manha: 9, tarde: 14, noite: 20, madrugada: 5 };

/**
 * The moment in the words, or undefined. `bare` also takes a duration with no
 * "em" or "daqui a" before it, as in "timer de 10 minutos". A moment already
 * gone comes back in the past.
 */
export function findWhen(text: string, now: Date, bare = false): When | undefined {
  const original = text.normalize('NFC');
  let flat = flatten(original);
  const cut: [number, number][] = [];
  const blank = (start: number, length: number) => {
    cut.push([start, start + length]);
    flat = flat.slice(0, start) + '\u0001'.repeat(length) + flat.slice(start + length);
  };
  const take = (pattern: RegExp): RegExpExecArray | undefined => {
    const match = pattern.exec(flat);
    if (!match) return undefined;
    blank(match.index, match[0].length);
    return match;
  };
  const rest = () => {
    let left = original;
    for (const [start, end] of [...cut].sort((a, b) => b[0] - a[0])) left = `${left.slice(0, start)} ${left.slice(end)}`;
    return left.replace(/\s+/g, ' ').trim();
  };
  const relative = take(fromNow);
  if (relative) {
    const inMs = takeSpan(relative);
    return { at: now.getTime() + inMs, inMs, rest: rest() };
  }

  const said = take(day);
  let hour: number | undefined;
  let minute = 0;
  let of: string | undefined;
  const noon = take(middle);
  if (noon) {
    hour = noon[1].startsWith('meio') ? 12 : 24;
    minute = noon[2] ? 30 : 0;
  } else {
    const digits = take(written);
    if (digits) {
      hour = Number(digits[1]);
      minute = Number(digits[2] ?? 0);
      of = digits[3];
    } else {
      // "as 3 caixas" is not an hour: it needs the accent, a mark of time, or nothing after it that it could count.
      const match = [...flat.matchAll(new RegExp(spoken, 'g'))].find(match =>
        /[àÀ]/.test(original.slice(match.index, match.index + match[1].length)) || match[3] || match[4] || match[5]
        || /^\s*(?:[,.!?\u0001]|$|(?:de|do|da|pra|para|que|eu)\b)/.test(flat.slice(match.index + match[0].length)));
      if (match) {
        blank(match.index, match[0].length);
        hour = value(match[2]);
        minute = match[4] === 'meia' ? 30 : match[4] ? value(match[4]) : 0;
        of = match[5];
      }
    }
  }
  if (!of && (said || hour !== undefined)) of = take(looseParts)?.[1];
  if (hour !== undefined && (hour > 24 || minute > 59)) return undefined;
  if (!said && hour === undefined) {
    const lasting = bare ? take(anySpan) : undefined;
    if (!lasting) return undefined;
    const inMs = takeSpan(lasting);
    return { at: now.getTime() + inMs, inMs, rest: rest() };
  }

  // Half a day is left open by "às 8": the part of the day settles it, or the next one to come.
  let open = false;
  if (hour === undefined) hour = usual[of ?? 'manha'];
  else if (of === 'tarde' || of === 'noite') hour = hour === 12 && of === 'noite' ? 24 : hour < 12 ? hour + 12 : hour;
  else if (!of && !noon && hour >= 1 && hour < 12) open = true;
  const at = (offset: number, hours: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minute).getTime();
  const nextOpen = (offset: number) => {
    if (offset > 0) return at(offset, open && hour! < 7 ? hour! + 12 : hour!);
    const morning = at(0, hour!);
    return open && morning <= now.getTime() ? at(0, hour! + 12) : morning;
  };
  let when: number;
  if (!said) {
    when = nextOpen(0);
    if (when <= now.getTime()) when = nextOpen(1);
  } else if (said[1]) when = nextOpen(0);
  else if (said[2]) when = nextOpen(2);
  else if (said[3]) when = nextOpen(1);
  else if (said[4]) {
    const ahead = (weekdays.indexOf(said[4]) - now.getDay() + 7) % 7;
    // Named on that very day, "segunda às 9" is the next one once 9 has passed, not tonight.
    when = ahead ? nextOpen(ahead) : at(0, hour);
    if (when <= now.getTime()) when = nextOpen(7);
  } else {
    const date = said[5] ? (said[5] === 'primeiro' ? 1 : value(said[5])) : Number(said[7]);
    const named = said[6] ?? said[8];
    const month = named === undefined ? undefined : /^\d/.test(named) ? Number(named) - 1 : months.indexOf(named);
    if (date < 1 || date > 31 || (month !== undefined && (month < 0 || month > 11))) return undefined;
    // The next time the calendar shows that date.
    let found: number | undefined;
    for (let ahead = 0; ahead <= 366 * 4 && found === undefined; ahead++) {
      const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
      if (candidate.getDate() !== date || (month !== undefined && candidate.getMonth() !== month)) continue;
      if (nextOpen(ahead) > now.getTime()) found = nextOpen(ahead);
    }
    if (found === undefined) return undefined;
    when = found;
  }
  return { at: when, rest: rest() };
}

/** The hour as a person says it: "6 e 56 da noite", "uma da tarde", "meio-dia". */
export function sayHour(time: Date): string {
  const hour = time.getHours();
  const minutes = time.getMinutes() ? ` e ${time.getMinutes()}` : '';
  if (hour === 0) return `meia-noite${minutes}`;
  if (hour === 12) return `meio-dia${minutes}`;
  const of = hour < 6 ? 'da madrugada' : hour < 12 ? 'da manhã' : hour < 18 ? 'da tarde' : 'da noite';
  return `${hour % 12 === 1 ? 'uma' : hour % 12 === 2 ? 'duas' : hour % 12}${minutes} ${of}`;
}

/** Whole days from `now`'s day to `time`'s. */
export function daysTo(time: Date, now: Date): number {
  const start = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((start(time) - start(now)) / 86_400_000);
}

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const date = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });

/** A moment as a person says it: "às 3 da tarde", "amanhã ao meio-dia", "dia 25 de dezembro às 10 da manhã". */
export function sayWhen(at: number, now: Date): string {
  const time = new Date(at);
  const hour = time.getHours();
  const days = daysTo(time, now);
  const on = days === 0 ? '' : days === 1 ? 'amanhã ' : days === -1 ? 'ontem ' : days > 1 && days < 7 ? `${weekday.format(time)} ` : `dia ${date.format(time)} `;
  return `${on}${hour === 12 ? 'ao' : hour === 0 || hour % 12 === 1 ? 'à' : 'às'} ${sayHour(time)}`;
}
