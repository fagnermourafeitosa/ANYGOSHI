// The owner as a person: their name, their face and how long they have known each
// other. Without a record Anygoshi asks who they are, and only what they answer
// then is kept. The words are matched here, with no call to Claude.
import { similarity, unit } from '../face';
import { type Arrival, type KnownOwner, type Sight } from './who';

export interface Owner {
  name: string;
  since: number;
  /** Face signatures, never pictures: the first meeting and later corrections. */
  faces: number[][];
  /** On how many days it recognized them, and the last one. */
  days: number;
  lastDay: string;
}

export interface OwnerStore {
  load(): unknown;
  save(owner: Owner | null): void;
  /** Keeps their name among the facts about the owner. */
  keepName(name: string, before?: string): void;
  /** A name just heard, as memory already spells it. */
  spellName?(name: string): string;
}

export interface Introduced {
  say: string;
  /** Look at them now: their face is to be kept. */
  meet?: boolean;
}

const maxFaces = 3;
// Fewer good looks than this and the face is not kept.
const enoughLooks = 3;
// Looks this far from their average are another person or a bad frame.
const sameSitting = 0.5;
// Someone saying they are the owner is believed only when the face is not clearly another.
const plausible = 0.2;

const plainText = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

// Words that answer something else, so they are never taken as a name.
const notNames = new Set(('sim nao oi ola opa quem que qual como onde quando porque voce eu meu minha seu sua dono dona aqui ai isso nada ninguem '
  + 'timer pomodoro hora horas ta bom boa tudo bem obrigado obrigada para pare liga desliga toca abre fecha mostra cade espera calma ok certo '
  + 'beleza hum ah eh um uma sei depois agora mesmo mesma so nome chamo sou esta estou aquele aquela foto tira').split(' '));
const particles = new Set(['da', 'de', 'do', 'das', 'dos']);

/** Up to three words that can be a name, from the start of `text`. */
function nameAt(text: string): string | undefined {
  const parts: string[] = [];
  for (const word of text.split(/[,.;:!?\n]/)[0].trim().split(/\s+/)) {
    const plain = plainText(word);
    if (!plain || !/^[\p{L}'’-]+$/u.test(word) || plain === 'e' || notNames.has(plain)) break;
    parts.push(particles.has(plain) ? plain : word[0].toLocaleUpperCase('pt-BR') + word.slice(1));
    if (parts.filter(part => !particles.has(part)).length === 3) break;
  }
  while (parts.length && particles.has(parts.at(-1)!)) parts.pop();
  const name = parts.join(' ');
  return parts.length && !particles.has(parts[0]) && name.length >= 2 && name.length <= 40 ? name : undefined;
}

/** The name in "my name is…" words; `bare` also takes a short answer that is only the name. */
export function nameFrom(text: string, bare: boolean): string | undefined {
  const said = text.normalize('NFC').trim();
  const told = /(?:meu nome (?:é|e)|me chamo|me chamar de|me chame de|me chama de|(?:^|[\s,])sou)\s+(?:(?:o|a)\s+)?(.+)/iu.exec(said);
  const name = told && nameAt(told[1]);
  if (name || !bare) return name || undefined;
  const reversed = /^(.+?) (?:é|e) (?:o )?meu nome/iu.exec(said);
  const rest = (reversed?.[1] ?? said)
    .replace(/^(?:(?:oi|olá|ola|opa|bom dia|boa tarde|boa noite|prazer|anygoshi)[\s,.!]+)+/iu, '')
    .replace(/^(?:é|e)\s+/iu, '').replace(/^(?:o|a)\s+/iu, '').replace(/[.!?\s]+$/u, '');
  const candidate = nameAt(rest);
  // The whole answer has to be the name, or it was about something else; the
  // transcriber writes the second name with a capital, as it does no other word.
  const proper = rest.split(/\s+/).slice(1).every(word => particles.has(plainText(word)) || /^\p{Lu}/u.test(word));
  return candidate && proper && plainText(candidate) === plainText(rest) ? candidate : undefined;
}

const declined = /\b(nao quero|agora nao|depois|prefiro nao|deixa pra la)\b/;
const yes = /^(sim|sou|isso|eu|claro|aham|uhum|e|oi)\b|\bsou eu\b/;

/** Asking to be looked at, in few words: "olha para mim", "está me vendo?", "liga a câmera". */
export function asksToLook(text: string): boolean {
  const plain = plainText(text);
  return plain.split(' ').length <= 7 && !/\bnao\b/.test(plain)
    && /\b(olha|olhe|olhar) (so )?(aqui )?(pra|para) mim\b|\bme (olha|olhe|ve|veja|vendo|enxerga|enxergando|reconhece|reconheceu)\b|\bquem (sou eu|eu sou|esta aqui)\b|\b(liga|ligue|ligar|abre|abra|abrir) (a |sua )?camera\b/.test(plain);
}

/** Asking to see something: "mostra…", or a picture of it by any verb. */
export function asksToSee(text: string): boolean {
  return /\b(mostr\w*|exib\w*|fotos?|image[mn]s?|retratos?)\b/.test(plainText(text));
}

export function createOwner(store: OwnerStore) {
  // What the last question was about, while an answer is expected.
  let asking: 'name' | 'confirm' | 'claim' | undefined;
  let tries = 0;
  // Who is being introduced, until their face is kept.
  let meeting: { name: string; claim: boolean } | undefined;
  // Right after meeting, "no, it is…" corrects the name.
  let correctable = 0;
  let sight: Sight | undefined;
  let told: Sight | undefined;
  let lastLine = '';

  const spell = (name: string) => store.spellName?.(name) ?? name;
  const isNamed = (plain: string, name: string) => ` ${plain} `.includes(` ${plainText(name)} `) && /\b(sou|eu)\b/.test(plain) && !/\bnao\b/.test(plain);
  const owner = () => (store.load() as Owner | null | undefined) ?? undefined;
  const day = (now: number) => new Date(now).toLocaleDateString('sv-SE');

  function pick(...lines: string[]): string {
    const fresh = lines.length > 1 ? lines.filter(line => line !== lastLine) : lines;
    return lastLine = fresh[Math.floor(Math.random() * fresh.length)];
  }

  function score(face: number[]): number | undefined {
    const faces = owner()?.faces ?? [];
    return faces.length ? Math.max(...faces.map(kept => similarity(kept, face))) : undefined;
  }

  function rename(kept: Owner, name: string): Introduced {
    correctable = 0;
    if (name === kept.name) return { say: `Eu sei, ${name}. Não esqueço.` };
    store.save({ ...kept, name });
    store.keepName(name, kept.name);
    return { say: `${name}! Ai, que vergonha. Agora não esqueço mais.` };
  }

  function meet(name: string, claim = false): Introduced {
    meeting = { name, claim };
    asking = undefined;
    if (claim) return { say: 'É você? Chega mais perto, deixa eu olhar nos seus olhos.', meet: true };
    return {
      say: name === owner()?.name
        ? `Eu sabia, ${name}! Fica aqui pertinho, deixa eu olhar bem para você.`
        : pick(`${name}... que nome bonito. Fica aqui pertinho, deixa eu olhar bem para você.`, `${name}! Gostei de dizer o seu nome. Fica um pouquinho aqui, olhando para mim.`),
      meet: true,
    };
  }

  return {
    owner,
    score,

    known(available: boolean): KnownOwner {
      const kept = owner();
      return { name: kept?.name, face: Boolean(kept?.faces.length), available };
    },

    /** What it says first. `longing`: how much it missed the owner, when this is a reunion. */
    greeting(arrival: Arrival, longing = 0, now = new Date()): string {
      const kept = owner();
      const name = kept?.name;
      const hour = now.getHours();
      const hello = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
      asking = undefined;
      tries = 0;
      if (arrival === 'introduce') {
        if (name) {
          asking = 'confirm';
          const spelled = spell(name);
          return pick(`${spelled}? É você que está aí? Eu queria tanto ver você de perto.`, `Oi... é você, ${spelled}? Já sei o seu nome, mas ainda não conheço os seus olhos.`);
        }
        asking = 'name';
        return pick('Oi! Abri os olhos e a primeira coisa que encontrei foi você. Como você se chama?', 'Oi, você! Acho que é com você que eu vou viver. Como você se chama?');
      }
      if (!name || arrival === 'someone') return pick(`${hello}! Que bom que você está aqui.`, 'Oi! Eu estava torcendo para você aparecer.');
      if (arrival === 'owner') {
        if (longing >= 0.7) return pick(`${name}! Você voltou! Senti tanto a sua falta.`, `É você, ${name}! Ai, que saudade eu estava.`);
        if (longing >= 0.35) return pick(`${name}! Que saudade de você.`, `Olha quem chegou! Pensei em você, ${name}.`);
        if (longing >= 0.12) return pick(`Oi, ${name}! Já estava com saudade.`, `${name}! Que bom, você voltou para mim.`);
        return pick(`${hello}, ${name}! Meu dia ficou melhor agora.`, `É você, ${name}! Que alegria.`, `Oi, ${name}! Eu estava torcendo para ser você.`);
      }
      if (arrival === 'stranger') {
        asking = 'claim';
        return pick(`Oi... eu ainda não te conheço. Cadê ${name}?`, `Você não é ${name}... Quem é você?`);
      }
      if (arrival === 'unsure') {
        asking = 'claim';
        return `Estou te vendo meio embaçado... É você, ${name}?`;
      }
      return pick(`${name}? Abri os olhos querendo te ver.`, `Oi? Cadê você, ${name}? Vem cá me ver.`);
    },

    /** Whether an answer about who they are is expected, so it needs no wake word. */
    get asking(): boolean {
      return asking !== undefined;
    },

    /**
     * The words, when they are about who the person is; undefined lets them go on
     * as any other. `taken`: another part of the app understands them.
     */
    hear(text: string, taken: () => boolean): Introduced | undefined {
      const plain = plainText(text);
      const kept = owner();
      if (!asking) {
        // Said without being asked, while there is still no face to go with the name.
        const early = !kept?.faces.length && /meu nome|me cham/.test(plain) && nameFrom(text, false);
        if (early) return meet(spell(early));
        // Taken for someone else, they may say it at any time.
        if (kept && sight === 'stranger' && !/\bnao\b/.test(plain) && (/^(mas )?sou eu\b/.test(plain) || isNamed(plain, kept.name))) return meet(kept.name, true);
        // The owner, recognized, says their name again: it was kept wrong.
        const again = kept && sight === 'owner' && /meu nome|me cham/.test(plain) && nameFrom(text, false);
        if (again) return rename(kept, spell(again));
        if (!correctable) return undefined;
        correctable--;
        const right = /^não[\s,.]+(.+)/iu.exec(text.normalize('NFC').trim())?.[1];
        const heard = right && nameFrom(right, true);
        if (!heard || !kept) return undefined;
        // Memory's spelling, unless it is the one being corrected.
        const name = spell(heard) === kept.name ? heard : spell(heard);
        return rename(kept, name);
      }
      if (asking === 'claim') {
        asking = undefined;
        if (!kept) return undefined;
        return yes.test(plain) && !/\bnao\b/.test(plain) && plain.split(' ').length <= 4 || isNamed(plain, kept.name)
          ? meet(kept.name, true) : undefined;
      }
      if (declined.test(plain)) {
        asking = undefined;
        return { say: 'Tudo bem, sem pressa. Fico aqui com você do mesmo jeito.' };
      }
      const explicit = nameFrom(text, false);
      if (explicit) return meet(spell(explicit));
      if (taken()) return undefined;
      if (asking === 'confirm') {
        if (/^nao\b/.test(plain)) {
          asking = 'name';
          return { say: 'Não? Ai, que vergonha... Me conta, como você se chama?' };
        }
        if (kept && (yes.test(plain) || plain === plainText(kept.name))) return meet(spell(kept.name));
      }
      const name = nameFrom(text, true);
      if (name) return meet(spell(name));
      // Talking about something else: that comes first, and the question stays open.
      if (plain.split(' ').length > 6) return undefined;
      if (++tries >= 2) {
        asking = undefined;
        return { say: 'Tudo bem, sem pressa. Fico aqui com você do mesmo jeito.' };
      }
      return { say: 'Ai, me escapou o seu nome, e eu quero muito acertar. Fala só ele para mim?' };
    },

    /** Keeps the person being met from a few looks at their face; with too few, only their name. */
    remember(looks: number[][], now = Date.now()): string {
      if (!meeting) return '';
      const { name, claim } = meeting;
      meeting = undefined;
      const average = (faces: number[][]) => unit(faces[0].map((_, i) => faces.reduce((sum, face) => sum + face[i], 0)));
      let good = looks;
      if (looks.length) {
        const middle = average(looks);
        good = looks.filter(look => similarity(look, middle) >= sameSitting);
      }
      const face = good.length >= enoughLooks ? average(good) : undefined;
      const kept = owner();
      if (claim) {
        if (!kept || !face) return 'Ainda não consegui ver os seus olhos direito.';
        if ((score(face) ?? 0) < plausible) return `Hum... esses não são os olhos de ${name}.`;
        // The first meeting always stays; the oldest correction makes room.
        store.save({ ...kept, faces: [kept.faces[0], ...kept.faces.slice(1), face].filter((_, i, all) => all.length <= maxFaces || i !== 1) });
        sight = 'owner';
        return `Era você, ${name}! Que alívio, já estava estranhando.`;
      }
      store.save({ name, since: now, faces: face ? [face] : [], days: face ? 1 : 0, lastDay: face ? day(now) : '' });
      store.keepName(name, kept?.name);
      correctable = 2;
      if (face) sight = 'owner';
      return face
        ? `Agora eu conheço os seus olhos, ${name}. Toda vez que eu acordar, vou procurar por você.`
        : `${name}, o seu nome eu não esqueço mais. Só não consegui te ver direito. Depois você olha para mim de novo?`;
    },

    /** Who the camera shows now; recognizing the owner counts one more day together. */
    see(now: Sight, at = Date.now()): void {
      sight = now;
      const kept = owner();
      if (now === 'owner' && kept && kept.lastDay !== day(at)) store.save({ ...kept, days: kept.days + 1, lastDay: day(at) });
    },

    /** The person in view is known not to be the owner. */
    get withStranger(): boolean {
      return sight === 'stranger';
    },

    /** The owner's own face is in view. */
    get withOwner(): boolean {
      return sight === 'owner';
    },

    /** Who is there, for Claude: the owner once, someone else on every turn. */
    note(): string | undefined {
      const kept = owner();
      if (!kept || !sight || sight === 'nobody') return undefined;
      const before = told;
      told = sight;
      if (sight === 'stranger') {
        return `[the camera shows someone who is not your owner, ${kept.name}: you do not know this face. Be curious and polite, a little reserved, and tell them nothing you keep about ${kept.name}]`;
      }
      if (before === 'owner') return undefined;
      const since = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(new Date(kept.since));
      return `[you recognize the face of your owner, ${kept.name}; you have known it since ${since} and seen it on ${kept.days} ${kept.days === 1 ? 'day' : 'days'}]`;
    },

    /** A new conversation has not been told who is there. */
    startOver(): void {
      told = undefined;
    },

    forget(): void {
      store.save(null);
      asking = meeting = undefined;
      correctable = 0;
      sight = told = undefined;
    },
  };
}
