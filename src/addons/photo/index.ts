// The photo: when the owner asks for a picture, Anygoshi looks through the
// camera. The asking is understood here, locally; what it sees is described by
// Claude, which gets the photo with the owner's words.
import type { AddonModule } from '../addon';

const asks = /\b(?:fotos?|fotografa\w*|fotografia|selfie|retrato)\b/;
const shows = /\b(?:mostr\w*|exib\w*)\b/;

export const photo: AddonModule = {
  name: 'photo',
  create() {
    return {
      // Asking to be shown a photo is the gallery's, not a new photo.
      hear: words => asks.test(words.plain) && !shows.test(words.plain) ? { say: '', look: true } : undefined,
    };
  },
};
