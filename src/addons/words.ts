// The owner's words in Portuguese, made easy to match: lower case, no accents,
// no punctuation; numbers written as words turned into digits; and durations.
import type { Words } from './addon';

export function words(text: string): Words {
  const plain = text
    .toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, plain: digits(plain) };
}

const units: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19,
};
const tens: Record<string, number> = {
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
};

/** Numbers written as words, up to 99 (and "cem"), turned into digits. */
function digits(plain: string): string {
  const out: string[] = [];
  const list = plain.split(' ');
  for (let i = 0; i < list.length; i++) {
    const word = list[i];
    if (word === 'cem') { out.push('100'); continue; }
    if (word in tens) {
      let value = tens[word];
      if (list[i + 1] === 'e' && list[i + 2] in units && units[list[i + 2]] < 10) {
        value += units[list[i + 2]];
        i += 2;
      }
      out.push(String(value));
      continue;
    }
    // "um", "uma" stay words unless a unit of time follows, so articles survive.
    if (word in units && (!['um', 'uma'].includes(word) || /^(segundo|minuto|min|hora|h)/.test(list[i + 1] ?? ''))) {
      out.push(String(units[word]));
      continue;
    }
    out.push(word);
  }
  return out.join(' ');
}

/** Edit distance between two short words. */
export function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const kept = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = kept;
    }
  }
  return row[b.length];
}

/**
 * Whether `word` is in the words, allowing for how the transcriber mishears
 * a long word: a letter or two off, or split in two or three.
 */
export function hasWord(plain: string, word: string, slack = 2): boolean {
  const list = plain.split(' ');
  for (let i = 0; i < list.length; i++) {
    for (const candidate of [list[i], list.slice(i, i + 2).join(''), list.slice(i, i + 3).join('')]) {
      if (Math.abs(candidate.length - word.length) <= slack && distance(candidate, word) <= slack) return true;
    }
  }
  return false;
}

/** Whether the words ask about something instead of asking for it; Claude answers those, or does it if that was meant. */
export function asksAbout(plain: string): boolean {
  return /\b(?:o que|pra que|para que|quanto tempo|serve|funciona|como (?:eu|que|se|faz\w*|faco|us\w*|abr\w*|tir\w*)|(?:voce|vc|tu) (?:consegue|sabe|pode))\b/.test(plain);
}

const unitMs: [RegExp, number][] = [
  [/^(segundos?|seg|s)$/, 1_000],
  [/^(minutos?|min|mins|m)$/, 60_000],
  [/^(horas?|h)$/, 3_600_000],
];

/**
 * A duration in the words, with where it is: "10 minutos", "meia hora",
 * "1 hora e meia", "2 horas e 15 minutos", "90 segundos".
 */
export function duration(plain: string): { ms: number; start: number; end: number } | undefined {
  const half = /\bmeia hora\b/.exec(plain);
  const pattern = /\b(\d+)\s+(segundos?|seg|minutos?|mins?|horas?|h|s|m)\b(?:\s+e\s+(meia|(\d+)\s+(minutos?|mins?|segundos?|seg)))?/;
  const match = pattern.exec(plain);
  if (match) {
    const unit = unitMs.find(([test]) => test.test(match[2]))?.[1] ?? 60_000;
    let ms = Number(match[1]) * unit;
    if (match[3] === 'meia') ms += unit / 2;
    else if (match[4]) ms += Number(match[4]) * (unitMs.find(([test]) => test.test(match[5]))?.[1] ?? 60_000);
    return { ms, start: match.index, end: match.index + match[0].length };
  }
  if (half) return { ms: 30 * 60_000, start: half.index, end: half.index + half[0].length };
  return undefined;
}

/** A duration said back in Portuguese. */
export function sayDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts: string[] = [];
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hora' : 'horas'}`);
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`);
  if (seconds && !hours) parts.push(`${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`);
  return parts.join(' e ') || 'agora';
}
