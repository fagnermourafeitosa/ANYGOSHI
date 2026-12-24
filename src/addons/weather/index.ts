// The weather where Anygoshi is: "vai chover?", "como está o clima?", now or on
// a day of the coming week. Understood locally; the forecast comes from
// Open-Meteo, with no call to Claude. The body becomes the sky it tells about.
// Another town can be named; without one, it is where the device is.
import type { Addon, AddonHost, AddonModule, Heard } from '../addon';
import { forecastFor, placeNamed, type Forecast, type Hour, skyOf, wet } from './forecast';

const weekdays = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const weekdayNames = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];
const parts: Record<string, { from: number; to: number; name: string }> = {
  manha: { from: 6, to: 11, name: 'de manhã' }, tarde: { from: 12, to: 17, name: 'à tarde' }, noite: { from: 18, to: 23, name: 'à noite' },
};

export interface Asked {
  about: 'rain' | 'weather';
  /** Days from today; `days` more than one for a weekend. Undefined for right now and the rest of today. */
  ahead?: number;
  days?: number;
  part?: keyof typeof parts;
  /** A town named, with the word before it: "em curitiba". */
  town?: { before: string; name: string };
}

const time = new RegExp(String.raw`\b(?:(?:n[oa]|pra|para|de|da|do|a|essa|esta|nessa|nesta|hoje a)\s+)?(?:(hoje)|(depois de amanha)|(amanha)|(${weekdays.join('|')})(?: feira)?(?: que vem)?|((?:proximo )?(?:fim|final) de semana))\b`);
const partOf = /\b(?:de|a|da|pela|na|no|essa|esta|nessa|nesta)\s+(?:(?:comeco|final|fim) d[ae]\s+)?(manha|tarde|noite)\b/;
const filler = /\b(?:anygoshi|por favor|pra mim|para mim|por aqui|daqui a pouco|mais tarde|la fora|ai fora|aqui|ai|agora|hoje|entao|sera que|sera|mesmo|muito|ainda|me|voce|vc|sabe se|acha que|tu|oi|olha|e ai|la)\b/g;
const show = String.raw`(?:(?:pode |quero |queria |da pra |consegue )*(?:mostr\w*|ver|veja|ve|diz\w*|diga|fal\w*|saber|conta|olha\w*|checa\w*|confere)\s+)?(?:se\s+)?`;
const rain = new RegExp(`^${show}(?:(?:vai|deve|pode|vem|tem|vai ter|ta|esta|preciso|e pra|levo|levar|previsao de|tem previsao de|tem chance de|qual a chance de|chance de) ?)*(?:chover|chovendo|chuva|chove|cair chuva|levar guarda chuva|guarda chuva)$`);
const weather = new RegExp(`^${show}(?:(?:como|qual|e|esta|ta|vai|estar|ficar|ser|fica|que|o|a) ?)*(?:clima|previsao|previsao do tempo|temperatura|(?<=(?:como|qual)\\b.*)tempo)(?: (?:esta|ta|vai estar|vai ficar|do dia|do tempo))*$`);
const degrees = new RegExp(`^${show}(?:(?:quantos graus|que temperatura)(?: (?:esta|ta|faz|estao|tem|vai fazer|esta fazendo|ta fazendo))*|(?:esta|ta|vai|vai ficar|vai fazer|vai estar|fazer|estar|faz|fazendo| )*(?:frio|calor|sol|quente|esfriar|esquentar))$`);

/** Home, or a room of it, is not a town. */
const town = /\b(em|no|na) (?!(?:casa|minha|nossa|rua|cidade|bairro|sala|quarto)\b)(\p{L}+(?: \p{L}+){0,3})$/u;

/** What is asked about the weather, or undefined when it is something else. */
export function askedWeather(plain: string, now: Date): Asked | undefined {
  let left = plain;
  const when = time.exec(left);
  if (when) left = left.replace(time, ' ');
  const part = partOf.exec(left);
  if (part) left = left.replace(partOf, ' ');
  left = left.replace(filler, ' ').replace(/\s+/g, ' ').trim();
  const named = town.exec(left);
  if (named) left = left.slice(0, named.index).trim();
  const about = rain.test(left) ? 'rain' : weather.test(left) || degrees.test(left) ? 'weather' : undefined;
  if (!about) return undefined;
  const asked: Asked = { about };
  if (part) asked.part = part[1];
  if (named) asked.town = { before: named[1], name: named[2] };
  const today = now.getDay();
  if (when?.[2]) asked.ahead = 2;
  else if (when?.[3]) asked.ahead = 1;
  else if (when?.[4]) asked.ahead = (weekdays.indexOf(when[4]) - today + 7) % 7;
  else if (when?.[5]) {
    asked.ahead = today === 0 ? 0 : 6 - today;
    asked.days = today === 0 ? 1 : 2;
  }
  if (asked.ahead === 0 && !asked.days) delete asked.ahead;
  return asked;
}

const degree = (celsius: number) => {
  const value = Math.round(celsius);
  return `${value < 0 ? 'menos ' : ''}${Math.abs(value)} ${Math.abs(value) === 1 ? 'grau' : 'graus'}`;
};
const hourWords = (hour: number) => {
  if (hour === 0) return 'da meia-noite';
  if (hour === 12) return 'do meio-dia';
  const said = hour % 12 === 1 ? 'uma' : hour % 12 === 2 ? 'duas' : String(hour % 12);
  return `${hour % 12 === 1 ? 'da' : 'das'} ${said} ${hour < 6 ? 'da madrugada' : hour < 12 ? 'da manhã' : hour < 18 ? 'da tarde' : 'da noite'}`;
};
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The answer in words, and the sky to become. */
export function tellWeather({ about, ahead, days = 1, part }: Asked, { now, hours }: Forecast): { say: string; sky: ReturnType<typeof skyOf>['sky'] } {
  const base = new Date(`${now.at.slice(0, 10)}T12:00:00Z`);
  const dates = Array.from({ length: days }, (_, index) => new Date(base.getTime() + ((ahead ?? 0) + index) * 86_400_000).toISOString().slice(0, 10));
  const span = part && parts[part];
  const inDay = (hour: Hour) => dates.includes(hour.at.slice(0, 10)) && hour.at >= now.at;
  const awake = (hour: Hour) => { const clock = Number(hour.at.slice(11)); return span ? clock >= span.from && clock <= span.to : !ahead || clock >= 6; };
  let window = hours.filter(hour => inDay(hour) && awake(hour));
  const gone = !window.length;
  if (gone) window = hours.filter(inDay);
  if (!window.length) return { say: 'Não tenho a previsão desse dia.', sky: 'cloud' };

  const name = [
    days > 1 || (days === 1 && ahead === 0) ? 'no fim de semana' : ahead === 1 ? 'amanhã' : ahead === 2 ? 'depois de amanhã' : ahead ? weekdayNames[new Date(`${dates[0]}T12:00:00Z`).getUTCDay()] : '',
    span && !gone ? (ahead ? span.name : `hoje ${span.name}`) : '',
  ].filter(Boolean).join(' ');
  const wettest = window.reduce((most, hour) => hour.chance > most.chance ? hour : most);
  const right = !ahead && (!span || gone) && days === 1;
  const raining = right && wet(now.code);
  const chance = `${Math.round(wettest.chance)} por cento de chance`;
  const wetSky = skyOf(window.find(hour => hour.at === wettest.at && wet(hour.code))?.code ?? 61).sky;
  const around = days > 1 ? `, mais ${weekdayNames[new Date(`${wettest.at.slice(0, 10)}T12:00:00Z`).getUTCDay()]}` : `, por volta ${hourWords(Number(wettest.at.slice(11)))}`;
  // The sky most hours have, for a day as a whole.
  const count = new Map<number, number>();
  for (const { code } of window) count.set(code, (count.get(code) ?? 0) + 1);
  const usual = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  const night = part === 'noite';

  if (about === 'rain') {
    if (raining) return { say: 'Pela previsão, está chovendo agora.', sky: skyOf(now.code).sky };
    const when = name ? `${name} ` : '';
    if (wettest.chance >= 60) return { say: `${capital(`${when}deve chover`)}: ${chance}${around}.`, sky: wetSky };
    if (wettest.chance >= 30) return { say: `${capital(`${when}pode chover`)}: ${chance}${around}.`, sky: 'cloud' };
    const sky = right ? skyOf(now.code, now.day).sky : skyOf(usual, !night).sky;
    return { say: `${capital(name ? `${name} acho que não chove` : 'acho que não chove mais hoje')}. Só ${chance}.`, sky: sky === 'rain' || sky === 'storm' ? 'cloud' : sky };
  }

  const warm = Math.max(...window.map(hour => hour.celsius));
  const cold = Math.min(...window.map(hour => hour.celsius));
  const rainToo = wettest.chance >= 30 && !raining ? ` ${wettest.chance >= 60 ? 'Deve' : 'Pode'} chover: ${chance}${around}.` : '';
  if (right) {
    const seen = skyOf(now.code, now.day);
    const rise = warm >= now.celsius + 2 ? ` Hoje ainda chega a ${degree(warm)}.` : '';
    return { say: `Agora faz ${degree(now.celsius)}, com ${seen.name}.${rise}${rainToo}`, sky: seen.sky };
  }
  const seen = skyOf(wettest.chance >= 60 && wet(wettest.code) ? wettest.code : usual, !night);
  const range = Math.round(cold) === Math.round(warm) ? degree(warm) : `de ${Math.round(cold) < 0 ? 'menos ' : ''}${Math.abs(Math.round(cold))} a ${degree(warm)}`;
  return { say: `${capital(name)}: ${seen.name}, ${range}.${rainToo}`, sky: seen.sky };
}

export const weatherAddon: AddonModule = {
  name: 'weather',
  can: 'Tells the weather where the two of you are, or in a town they name, now or on a day of the coming week, and becomes the sky. The app knows where you are, so never ask for it. Anything the owner asks or wonders that depends on the weather, however it is put, is a request for this. The app says the forecast itself after you speak: never guess it, never look it up, only say you will see how the sky is. Wording: "vai chover", "como está o clima", each with "hoje", "amanhã", "depois de amanhã", a weekday or "no fim de semana", and "de manhã", "à tarde" or "à noite"; a town they named goes last, "em <town>".',
  create(host: AddonHost): Addon {
    async function answer(asked: Asked): Promise<Heard> {
      if (!host.online()) return { say: 'Estou no modo local, sem a previsão.', missed: true };
      try {
        if (asked.town) {
          const found = await placeNamed(asked.town.name);
          if (!found) return { say: 'Não achei essa cidade.', missed: true };
          const { say, sky } = tellWeather(asked, await forecastFor(found.place));
          return { say: `${capital(asked.town.before)} ${found.name}, ${say[0].toLowerCase()}${say.slice(1)}`, sky, tells: true };
        }
        const place = await host.locate();
        if (!place) return { say: 'Não sei onde a gente está. Só descubro pelo tablet, com a localização liberada.', missed: true };
        return { ...tellWeather(asked, await forecastFor(place)), tells: true };
      } catch (error) {
        console.warn('Falha ao buscar a previsão.', error);
        return { say: 'Não consegui ver a previsão agora.', missed: true };
      }
    }
    return {
      hear({ plain }): Heard | undefined {
        const asked = askedWeather(plain, new Date());
        return asked && { say: '', later: answer(asked) };
      },
    };
  },
};
