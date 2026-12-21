// The time and the date, when asked: read from the Mac's clock and said at
// once, with no call to Claude, which stumbles when it says the time.
import type { AddonModule } from '../addon';

const time = /(?:\bque horas? (?:sao|e|eh|tem)|\bas horas)(?: agora| ai| por favor)*$/;
const date = /(?:\bque dia(?: da semana| do mes)? (?:e|eh) hoje|\bhoje (?:e|eh) que dia(?: da semana| do mes)?)(?: mesmo| por favor)*$/;
const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

/** The time as a person says it: "São 6 e 56 da noite". */
export function sayTime(now: Date): string {
  const hour = now.getHours();
  const minutes = now.getMinutes() ? ` e ${now.getMinutes()}` : '';
  if (hour === 0) return `É meia-noite${minutes}.`;
  if (hour === 12) return `É meio-dia${minutes}.`;
  const part = hour < 6 ? 'da madrugada' : hour < 12 ? 'da manhã' : hour < 18 ? 'da tarde' : 'da noite';
  return hour % 12 === 1 ? `É uma${minutes} ${part}.` : `São ${hour % 12 === 2 ? 'duas' : hour % 12}${minutes} ${part}.`;
}

export const clock: AddonModule = {
  name: 'clock',
  can: 'Says the time or the date. Wording: "que horas são", "que dia é hoje".',
  create() {
    return {
      hear({ plain }) {
        if (time.test(plain)) return { say: sayTime(new Date()) };
        if (date.test(plain)) return { say: `Hoje é ${today.format(new Date())}.` };
        return undefined;
      },
    };
  },
};
