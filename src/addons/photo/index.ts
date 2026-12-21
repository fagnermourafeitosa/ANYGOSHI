// The photo: when the owner asks for a picture, Anygoshi looks through the
// camera. The asking is understood here, locally; what it sees is described by
// Claude, which gets the photo with the owner's words.
import type { AddonModule } from '../addon';
import { asksAbout } from '../words';

// Taking one, not just talking about photos: the verb has to be there.
const asks = /\b(?:tir\w*|bat\w*|faz\w*|faca)\b.*\b(?:fotos?|fotografia|selfie|retrato)\b|\bfotograf(?:a|e|ar)\b|^(?:uma )?selfie\b/;

export const photo: AddonModule = {
  name: 'photo',
  can: 'Takes a picture of the owner with the camera, for you to see and become. You cannot start it through a command: tell them to say "tira uma foto minha".',
  create() {
    return {
      hear: words => asks.test(words.plain) && !asksAbout(words.plain) ? { say: '', look: true } : undefined,
    };
  },
};
