// The voice controls. Microphone: record until a pause, get the transcript and
// Claude's reply from the main process, then speak it while playing Claude's
// score: postures, gazes, forms and the animations Claude wrote, timed to the words. New
// conversation: Claude forgets everything. Text goes to the drawer that slides
// out under the device.
import type { Moment, VoiceReply } from '../voice';
import type { Display } from './display';
import { emojiForeground, Foreground, prepareForeground } from './particles/foreground';
import { listenUntilPause } from './recording';
import { playSpeech } from './speech';

/** The first character when it is an emoji. */
function singleEmoji(text: string): string | undefined {
  const [first] = new Intl.Segmenter().segment(text.trim());
  return first && /\p{Extended_Pictographic}/u.test(first.segment) ? first.segment : undefined;
}

type Form = { form: Foreground; label: string };

// How long an emoji or picture stays before the body comes back: about 1.7 s for
// the particles to gather, and time to recognize it.
const minFormMs = 4_000;

/** The reply's picture, cut out of its background, or undefined when it fails. */
async function preparePicture(url: string): Promise<Form | undefined> {
  if (!url) return undefined;
  try {
    const bytes = await window.anygoshi.fetchImage(url);
    if (!bytes) return undefined;
    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      const form = await prepareForeground(bitmap);
      return form ? { form, label: 'imagem' } : undefined;
    } finally {
      bitmap.close();
    }
  } catch (error) {
    console.warn('Não foi possível usar a imagem.', url, error);
    return undefined;
  }
}

function emojiForm(text: string): Form | undefined {
  const emoji = singleEmoji(text);
  const form = emoji && emojiForeground(emoji);
  return form ? { form, label: emoji } : undefined;
}

/**
 * Where each word starts, as a fraction of the speech (0–1), weighted by length.
 * The same timing drives the score and the words in the drawer.
 */
function wordStarts(text: string): { words: string[]; starts: number[] } {
  const words = text.split(/\s+/).filter(Boolean);
  const total = Math.max(1, words.reduce((sum, word) => sum + word.length + 1, 0));
  let before = 0;
  const starts = words.map(word => ((before += word.length + 1) - word.length - 1) / total);
  return { words, starts };
}

/** The score in order, always starting at the first word. */
function score(reply: VoiceReply): Moment[] {
  const moments = (Array.isArray(reply.moments) ? reply.moments : [])
    .filter(moment => moment && typeof moment.at_word === 'number' && moment.posture)
    .sort((a, b) => a.at_word - b.at_word);
  if (moments.length && moments[0].at_word > 0) moments.unshift({ ...moments[0], at_word: 0, animations: [], form: 'body' });
  return moments;
}

function drawer(device: HTMLElement) {
  const ticker = device.querySelector<HTMLElement>('.ticker')!;
  const line = device.querySelector<HTMLElement>('#voice-status')!;
  let closing: number | undefined;

  function open(): void {
    window.clearTimeout(closing);
    device.dataset.drawer = 'open';
  }

  // Keeps the newest words in view when the line is wider than the drawer.
  function follow(): void {
    ticker.classList.toggle('tail', line.scrollWidth > ticker.clientWidth);
  }

  return {
    /** Shows a short status line. */
    say(text: string): void {
      open();
      line.textContent = text;
      follow();
    },
    /** Prepares a sentence to appear word by word; returns a function of playback progress. */
    reveal(text: string): (progress: number) => void {
      open();
      line.textContent = '';
      // A word appears when the speech reaches it.
      const { words, starts } = wordStarts(text);
      let shown = 0;
      return progress => {
        while (shown < words.length && starts[shown] <= progress + 0.04) {
          const word = document.createElement('span');
          word.className = 'word';
          word.textContent = words[shown++];
          line.append(word);
          follow();
        }
      };
    },
    close(after = 0): void {
      window.clearTimeout(closing);
      closing = window.setTimeout(() => {
        delete device.dataset.drawer;
        // Clear once the drawer is tucked away.
        window.setTimeout(() => { if (!device.dataset.drawer) line.textContent = ''; }, 300);
      }, after * 1000);
    },
  };
}

/** Wires the buttons. Returns `notify`, which shows a short message in the drawer. */
export function bindVoiceControl(display: Display): (message: string) => void {
  const device = document.querySelector<HTMLElement>('.device')!;
  const microphone = device.querySelector<HTMLButtonElement>('#voice-button')!;
  const reset = device.querySelector<HTMLButtonElement>('#reset-button')!;
  const text = drawer(device);

  function notify(message: string): void {
    text.say(message);
    text.close(4);
  }

  function state(id: string, label: string): void {
    microphone.dataset.state = id;
    microphone.setAttribute('aria-label', label);
    microphone.title = label;
  }

  function busy(value: boolean): void {
    microphone.disabled = value;
    reset.disabled = value;
  }

  async function speak(reply: VoiceReply): Promise<void> {
    const moments = score(reply);
    const uses = (form: string) => moments.some(moment => moment.form === form);
    if (!display.showingBeing) display.showBeing();
    const [speech, picture] = await Promise.all([
      window.anygoshi.synthesize(reply),
      uses('image') ? preparePicture(reply.image_url) : undefined,
    ]);
    const emoji = emojiForm(reply.emoji);

    const { starts } = wordStarts(reply.speech);
    let next = 0;
    let shape = 'body';
    // When the particles became something else: a form needs time to gather and be recognized.
    let shapedAt = 0;
    function play(moment: Moment): void {
      display.perform(moment.posture, moment.gaze);
      if (moment.form !== shape) {
        if (moment.form === 'body') {
          display.showBeing();
          shape = 'body';
        } else {
          // A picture that failed falls back to the emoji, and the other way around.
          const form = moment.form === 'image' ? picture ?? emoji : emoji ?? picture;
          if (form && display.transformInto(form.form, form.label)) {
            shape = moment.form;
            shapedAt = performance.now();
          }
        }
      }
      // Body animations only play while the particles are the body.
      if (shape === 'body') for (const animation of moment.animations ?? []) display.animate(animation);
    }

    const reveal = text.reveal(reply.speech);
    display.setActivity('speaking');
    state('speaking', 'Falando');
    device.classList.add('speaking');
    try {
      await playSpeech(speech, (level, progress) => {
        while (next < moments.length && (starts[moments[next].at_word] ?? 1) <= progress) {
          // A form that just appeared stays until it can be seen; the next moment waits for it.
          if (shape !== 'body' && moments[next].form !== shape && performance.now() - shapedAt < minFormMs) break;
          play(moments[next++]);
        }
        display.setSpeech(level);
        reveal(progress);
      });
    } finally {
      device.classList.remove('speaking');
      display.setActivity('idle');
      if (shape !== 'body') display.showBeing();
      if (reply.after) display.perform(reply.after);
    }
    text.close(3);
  }

  microphone.addEventListener('click', async () => {
    busy(true);
    state('opening', 'Abrindo microfone');
    try {
      if (!await window.anygoshi.requestMicrophone()) {
        notify('Permita o microfone nos Ajustes do Mac.');
        return;
      }
      if (!display.showingBeing) display.showBeing();
      let wav: ArrayBuffer | undefined;
      try {
        wav = await listenUntilPause(() => {
          state('listening', 'Ouvindo');
          display.setActivity('listening');
          text.say('ouvindo…');
        }, level => display.hear(level));
      } finally {
        display.hear(undefined);
        display.setActivity('idle');
      }
      if (!wav) {
        notify('Não ouvi nada. Tente de novo.');
        return;
      }

      state('thinking', 'Pensando');
      text.say('pensando…');
      display.setActivity('thinking');
      let turn: Awaited<ReturnType<typeof window.anygoshi.converse>>;
      try {
        turn = await window.anygoshi.converse(wav);
      } finally {
        display.setActivity('idle');
      }
      const { transcript, reply, notice } = turn;
      if (reply) {
        await speak(reply);
      } else {
        display.relax();
        notify(notice ?? `Ouvi: ${transcript}`);
      }
    } catch (error) {
      const permissionDenied = error instanceof DOMException && error.name === 'NotAllowedError';
      notify(permissionDenied ? 'Permita o microfone nos Ajustes do Mac.' : 'Não foi possível processar a fala.');
      display.relax();
      console.warn('Falha no turno de voz.', error);
    } finally {
      state('idle', 'Falar');
      busy(false);
    }
  });

  reset.addEventListener('click', async () => {
    await window.anygoshi.resetConversation();
    display.relax();
    display.forgetAnimations();
    notify('Conversa nova.');
  });
  return notify;
}
