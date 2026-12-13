// The voice controls. Microphone: record until a pause, get the transcript and
// Claude's reply from the main process, then speak it with the face (or a
// transformation) moving along. New conversation: Claude forgets everything.
// Text goes to the drawer that slides out under the device.
import type { VoiceReply } from '../voice';
import type { Display } from './display';
import { emojiForeground, Foreground, prepareForeground } from './particles/foreground';
import { listenUntilPause } from './recording';
import { playSpeech } from './speech';

/** The first character when it is an emoji. */
function singleEmoji(text: string): string | undefined {
  const [first] = new Intl.Segmenter().segment(text.trim());
  return first && /\p{Extended_Pictographic}/u.test(first.segment) ? first.segment : undefined;
}

/**
 * What to turn into while speaking, per the reply: a real picture cut out of
 * its background, or an emoji (also the fallback when the picture fails).
 * Undefined means staying as the face.
 */
async function prepareForm(reply: VoiceReply): Promise<{ form: Foreground; label: string } | undefined> {
  if (reply.mostrar === 'rosto') return undefined;
  if (reply.mostrar === 'imagem' && reply.imagem_url) {
    try {
      const bytes = await window.anygoshi.fetchImage(reply.imagem_url);
      if (bytes) {
        const bitmap = await createImageBitmap(new Blob([bytes]));
        try {
          const form = await prepareForeground(bitmap);
          if (form) return { form, label: 'imagem' };
        } finally {
          bitmap.close();
        }
      }
    } catch (error) {
      console.warn('Não foi possível usar a imagem.', reply.imagem_url, error);
    }
  }
  const emoji = singleEmoji(reply.emoji);
  const form = emoji && emojiForeground(emoji);
  return form ? { form, label: emoji } : undefined;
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
      const words = text.split(/\s+/).filter(Boolean);
      const total = words.reduce((sum, word) => sum + word.length + 1, 0);
      // A word appears when the speech reaches it, weighted by length.
      let before = 0;
      const starts = words.map(word => (before += word.length + 1) - word.length - 1);
      let shown = 0;
      return progress => {
        while (shown < words.length && starts[shown] / total <= progress + 0.04) {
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

export function bindVoiceControl(display: Display): void {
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
    let face = Promise.resolve();
    if (reply.mostrar !== 'rosto' || display.hasPortrait) display.setExpression(reply.expressao);
    else face = display.showPortrait(reply.expressao);
    const [speech, shape] = await Promise.all([window.anygoshi.synthesize(reply), prepareForm(reply), face]);

    const transformed = shape ? display.transformInto(shape.form, shape.label) : false;
    // Nothing to turn into after all: make sure the face is there to speak.
    if (!shape && !display.hasPortrait) await display.showPortrait(reply.expressao);
    const reveal = text.reveal(reply.fala);
    state('speaking', 'Falando');
    device.classList.add('speaking');
    try {
      await playSpeech(speech, (level, progress) => {
        display.setSpeech(level);
        reveal(progress);
      });
    } finally {
      device.classList.remove('speaking');
      if (transformed) await display.showPortrait(reply.expressao);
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
      const wav = await listenUntilPause(() => {
        state('listening', 'Ouvindo');
        text.say('ouvindo…');
      });
      if (!wav) {
        notify('Não ouvi nada. Tente de novo.');
        return;
      }

      state('thinking', 'Pensando');
      text.say('pensando…');
      display.setExpression('concentracao');
      const { transcript, reply, notice } = await window.anygoshi.converse(wav);
      if (reply) {
        await speak(reply);
      } else {
        display.setExpression('neutro');
        notify(notice ?? `Ouvi: ${transcript}`);
      }
    } catch (error) {
      const permissionDenied = error instanceof DOMException && error.name === 'NotAllowedError';
      notify(permissionDenied ? 'Permita o microfone nos Ajustes do Mac.' : 'Não foi possível processar a fala.');
      display.setExpression('neutro');
      console.warn('Falha no turno de voz.', error);
    } finally {
      state('idle', 'Falar');
      busy(false);
    }
  });

  reset.addEventListener('click', async () => {
    await window.anygoshi.resetConversation();
    display.setExpression('neutro');
    notify('Conversa nova.');
  });
}
