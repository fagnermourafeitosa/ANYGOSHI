// Starting early. While Claude still writes a reply's moments, its speech and
// picture are already known: the voice is made sentence by sentence and the
// picture is downloaded right away, so when the renderer asks for them they
// are ready or on their way. Each new turn forgets the last one's.
import type { Picture } from './image-fetch';
import { sentences } from './voice';

export function createPrefetch(
  synthesize: (text: string) => Promise<Buffer>,
  fetchPicture: (url: string, search: string) => Promise<Picture | undefined>,
) {
  let voices = new Map<string, Promise<Buffer>>();
  let pictures = new Map<string, Promise<Picture | undefined>>();

  return {
    /** A new turn: what the last one started is no longer needed. */
    clear(): void {
      voices = new Map();
      pictures = new Map();
    },

    /** Starts making the voice, one sentence after another, the first one first. */
    startSpeech(speech: string): void {
      let previous: Promise<unknown> = Promise.resolve();
      for (const sentence of sentences(speech)) {
        const started = voices.get(sentence);
        if (started) { previous = started; continue; }
        // One at a time: the local voice is fastest on one request, and the first is needed first.
        const voice = previous.catch(() => undefined).then(() => synthesize(sentence));
        voice.catch(() => undefined);
        voices.set(sentence, voice);
        previous = voice;
      }
    },

    /** Starts downloading the picture. */
    startPicture(url: string, search: string): void {
      const key = `${url}\n${search}`;
      if (!pictures.has(key)) pictures.set(key, fetchPicture(url, search).catch(() => undefined));
    },

    /** The voice for a piece of speech: the one already started, or a new one. */
    speech(text: string): Promise<Buffer> {
      return voices.get(text) ?? synthesize(text);
    },

    /** The picture: the download already started, or a new one. */
    picture(url: string, search: string): Promise<Picture | undefined> {
      return pictures.get(`${url}\n${search}`) ?? fetchPicture(url, search);
    },
  };
}
