// The gallery: pictures kept by name, already turned into cut-outs, so asking
// for one forms it at once. A picture pasted in is shown and Anygoshi asks who
// it is; the next words name it. The owner's own photo, when they ask for one,
// is kept too. All of it is understood locally, with no call to Claude. A name
// that is not kept goes on to Claude, who can become a public figure from the web.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SavedForm } from '../../voice';
import type { AddonModule, Heard, Words } from '../addon';
import { distance } from '../words';

interface Item {
  name: string;
  /** The name as matched: lower case, no accents. */
  plain: string;
  file: string;
  bounds: SavedForm['bounds'];
  aspectRatio: number;
  at: number;
}

/** What the screen hands over: a cut-out, pasted in or of the owner. */
interface Incoming {
  png: Uint8Array;
  bounds: SavedForm['bounds'];
  aspectRatio: number;
  owner?: boolean;
}

// How long a pasted picture waits for its name.
const namingMs = 3 * 60_000;
// The owner's own photo is kept under this key.
const ownerKey = 'owner';
const ownerLabel = 'você';

const shows = /\b(?:mostr\w*|exib\w*)\b(.*?)\b(?:image[mn]s?|fotos?|retratos?)\b\s*(?:(?:de|do|da|dos|das)\s+)?(.*)$/;
// The owner asking for their own: "minha foto", "foto minha", "foto de mim".
const ownerBefore = /\b(?:minha|me)\b/;
const ownerAfter = /^(?:minha|mim|eu)\b/;
// Asking who is kept: "quem você conhece", "de quem você tem foto", "quais fotos você tem".
const lists = /\bquem (?:voce|vc|tu) (?:conhece|lembra|tem)\b|\bde quem (?:voce|vc|tu)? ?tem (?:image[mn]s?|fotos?)\b|\b(?:quais|que) (?:image[mn]s?|fotos?) (?:voce|vc|tu)? ?(?:tem|guardou)\b|\blist\w* (?:as |suas )?(?:image[mn]s?|fotos?)\b/;
// Showing by name alone: "mostra o Fabio". Taken only when the name is kept.
const showsName = /\b(?:mostr\w*|exib\w*)\s+(?:(?:o|a|os|as|me|pra mim|pro|pra)\s+)*(.+)$/;
// Said after the name, not part of it.
const polite = /(?: (?:pra|para) (?:mim|eu ver)| por favor| ai| de novo)+$/;
// A question is not a name.
const asking = /^(?:quem|que|qual|quais|como|onde|quando|por que|porque|cade)\b/;
const declines = /^(?:ninguem|esquece\w*|deixa\w*|nada|nao|cancela\w*)\b/;
// Words before the name: "é a", "essa é o", "esse aqui é".
const lead = /^(?:(?:ess[ea]|aqui|ai|isso|isto)\s+)*(?:aqui\s+)?(?:e|eh|se chama|chama)?\s*(?:o|a|os|as|um|uma|meu|minha)?\s+/i;

function incoming(input: unknown): Incoming | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const { png, bounds, aspectRatio, owner } = input as Partial<Incoming>;
  if (!(png instanceof Uint8Array) || png.byteLength > 4_000_000 || !bounds || typeof aspectRatio !== 'number') return undefined;
  return { png, bounds, aspectRatio, owner: owner === true };
}

/**
 * The target of "show" as transcribed, when it reads as someone's name: the
 * transcriber writes names with capitals ("Carla", "Seu Joaquim", "Ana de
 * Souza"); things come in lower case or with an article ("um gato").
 */
function properName(words: Words, plain: string): string | undefined {
  const count = plain.split(' ').length;
  const after = polite.exec(words.plain)?.[0].trim().split(' ').length ?? 0;
  const all = words.text.trim().split(/\s+/);
  const said = all.slice(0, all.length - after).slice(-count).map(word => word.replace(/[.!?,]+$/, ''));
  if (said.length !== count || !/^\p{Lu}/u.test(said[0])) return undefined;
  const linking = /^(?:de|da|do|das|dos|e)$/i;
  return said.every(word => /^\p{Lu}/u.test(word) || linking.test(word)) ? said.join(' ') : undefined;
}

/** The name in the owner's answer, as they said it, or undefined when it is not just a name. */
function nameIn(words: Words): { name: string; plain: string } | undefined {
  const plain = words.plain.replace(lead, '').trim();
  if (!plain || plain.split(' ').length > 5) return undefined;
  // The same words, as transcribed, keep their accents and capitals.
  const said = words.text.trim().replace(/[.!?,]+$/, '').split(/\s+/);
  const name = said.slice(said.length - plain.split(' ').length).join(' ');
  return { name: name.charAt(0).toUpperCase() + name.slice(1), plain };
}

export const gallery: AddonModule = {
  name: 'gallery',
  can: 'Keeps pictures by name and becomes them. To keep one, the owner pastes a picture on the window with Command V and then says the name; a photo you take of them is kept too. Wording to show one: "mostra foto de <name>", with the name exactly as listed in the turn, or "mostra minha foto" for the owner. A name that is not listed is not kept, so never put it in a command. When it is a public figure, become their picture from the web: asking to see a person is asking you to become them and stay, so every moment has the form image, `image_url` is their Wikipedia article and `keep_form` is true. When it is someone you do not know, say you have no picture of them and ask the owner to paste one: never show a stranger who has the same name.',
  create(host) {
    let items = host.load<Item[]>('items') ?? [];
    let waiting: (Incoming & { at: number }) | undefined;

    function keep(name: string, plain: string, picture: Incoming): void {
      mkdirSync(host.folder, { recursive: true });
      for (const old of items.filter(item => item.plain === plain)) rmSync(join(host.folder, old.file), { force: true });
      const file = `${Date.now()}.png`;
      writeFileSync(join(host.folder, file), picture.png);
      items = [...items.filter(item => item.plain !== plain),
        { name, plain, file, bounds: picture.bounds, aspectRatio: picture.aspectRatio, at: Date.now() }];
      host.save('items', items);
    }

    // How far a name may be from a kept one and still be it misheard.
    const near = (item: Item) => Math.max(1, Math.floor(item.plain.length / 3));

    function find(plain: string, loose = false): Item | undefined {
      let best: Item | undefined;
      let bestDistance = Infinity;
      for (const item of items) {
        const apart = distance(plain, item.plain);
        // Transcription slips in longer names; a short one must match, or it is another word.
        if (apart <= (loose ? near(item) : Math.floor(item.plain.length / 6)) && apart < bestDistance) {
          best = item;
          bestDistance = apart;
        }
      }
      return best;
    }

    /** Who is kept, said as a list: the owner last. */
    function kept(): string {
      const names = [...items].sort((a, b) => Number(a.plain === ownerKey) - Number(b.plain === ownerKey) || a.at - b.at)
        .map(item => item.plain === ownerKey ? ownerLabel : item.name);
      if (!names.length) return 'Ainda não guardei a foto de ninguém.';
      const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
      return `Tenho foto de ${list}.`;
    }

    function form(item: Item): Heard | undefined {
      try {
        const png = new Uint8Array(readFileSync(join(host.folder, item.file)));
        return { say: '', form: { label: item.name, png, bounds: item.bounds, aspectRatio: item.aspectRatio } };
      } catch {
        return { say: `Perdi a foto de ${item.name}.`, missed: true };
      }
    }

    return {
      receive(input) {
        const picture = incoming(input);
        if (!picture) return;
        if (picture.owner) return keep(ownerLabel, ownerKey, picture);
        waiting = { ...picture, at: Date.now() };
        host.say('Quem é?');
      },

      note: () => items.length ? `[pictures kept in the gallery: ${items.map(item => item.plain === ownerKey ? 'the owner' : item.name).join(', ')}]` : undefined,

      hear(words) {
        if (waiting && Date.now() - waiting.at > namingMs) waiting = undefined;
        // Another command is not an answer to "who is it?".
        const command = lists.test(words.plain) || shows.test(words.plain) || showsName.test(words.plain);
        if (waiting && !command && !asking.test(words.plain) && !words.text.includes('?')) {
          if (declines.test(words.plain)) {
            waiting = undefined;
            return { say: 'Tá bom, não guardo.' };
          }
          const named = nameIn(words);
          if (named) {
            keep(named.name, named.plain, waiting);
            waiting = undefined;
            return { say: `Guardei: ${named.name}.` };
          }
        }

        if (lists.test(words.plain)) return { say: kept() };

        const asked = shows.exec(words.plain);
        if (!asked) {
          const named = showsName.exec(words.plain);
          return named ? keptOrUnknown(named[1].trim()) : undefined;
        }
        const who = asked[2].trim();
        if ((!who && ownerBefore.test(asked[1])) || ownerAfter.test(who)) {
          const owner = items.find(item => item.plain === ownerKey);
          return owner ? form(owner) : { say: 'Ainda não tenho foto sua.', missed: true };
        }
        if (!who) return undefined;
        return keptOrUnknown(who);

        /** A kept picture; a name with none, answered here; anything else Claude may find. */
        function keptOrUnknown(said: string): Heard | undefined {
          const target = said.replace(polite, '');
          const item = find(target, words.mended);
          if (item) return form(item);
          const name = properName(words, target);
          // Close to a kept name, it is most likely that one misheard: shown, and named so a mistake is clear.
          const close = find(target, true);
          if (close && name) {
            const found = form(close);
            return found?.form ? { ...found, say: `Achei: ${close.name}.` } : found;
          }
          // The same in lower case may be a thing: Claude, who has the list, decides.
          if (close) return undefined;
          // Online, Claude may know who it is and find a picture on the web.
          if (host.online() && !words.mended) return undefined;
          return name ? { say: `Não tenho foto de ${name}. Cola uma que eu guardo.`, missed: true } : undefined;
        }
      },
    };
  },
};
