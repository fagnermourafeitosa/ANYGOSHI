// The time and the date, when asked: read from the Mac's clock and said at
// once, with no call to Claude, which stumbles when it says the time. The body
// becomes the clock while it says the time, or stays as one when asked to.
import type { AddonModule } from '../addon';
import { distance } from '../words';

const time = /(?:\bque horas? (?:sao|e|eh|tem)|\bas horas)(?: agora| ai| por favor)*$/;
const date = /(?:\bque dia(?: da semana| do mes)? (?:e|eh) hoje|\bhoje (?:e|eh) que dia(?: da semana| do mes)?)(?: mesmo| por favor)*$/;
const polite = /(?: (?:pra|para) mim| por favor| agora| ai)+$/;
// What may come before "relógio" for it to be the one to become, and not a picture of one.
const becomes = /^(?:(?:pode|quero|que|voce|agora) )*(?:vir\w*|mostr\w*|exib\w*|fic\w*|ver|vej\w*|modo|transform\w*)(?: (?:me|se|um|o|de|como|em|no|num|modo))*$/;
const leaves = /^(?:(?:pode|agora) )*(?:tir\w*|fech\w*|escond\w*|sai\w*|par\w*|cheg\w*|deslig\w*)(?: (?:o|do|de|ser|com|modo|um))*$/;
// Without naming the clock, only while it is one.
const back = /^(?:(?:pode|agora|ja) )*(?:volt\w*|vir\w* (?:voce|o bichinho|bichinho))(?: (?:a|ao|o|pro|para|normal|ser|voce|que|era|antes|bichinho|seu|corpo))*$/;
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
  can: 'Says the time or the date, and becomes a clock. The app says the time itself after you speak, so never say it yourself. Wording: "que horas são", "que dia é hoje", "vira relógio" to stay as the clock, "tira o relógio" to go back to your body.',
  create() {
    let kept = false;
    return {
      hear({ plain }) {
        if (time.test(plain)) return { say: sayTime(new Date()), tells: true, clock: 'glance' };
        if (date.test(plain)) return { say: `Hoje é ${today.format(new Date())}.`, tells: true };
        const said = plain.replace(polite, '');
        const list = said.split(' ');
        if (distance(list.at(-1) ?? '', 'relogio') <= 2) {
          const before = list.slice(0, -1).join(' ');
          if (!before || becomes.test(before)) {
            kept = true;
            return { say: '', clock: 'keep' };
          }
          if (leaves.test(before)) {
            kept = false;
            return { say: '', clock: 'leave' };
          }
        }
        if (kept && back.test(said)) {
          kept = false;
          return { say: '', clock: 'leave' };
        }
        return undefined;
      },
    };
  },
};
