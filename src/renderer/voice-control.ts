// The voice controls. The microphone listens all the time: each utterance, cut
// at a two-second pause, goes to the main process for the transcript and Claude's
// reply, which is spoken while playing Claude's score: postures, gazes, forms and
// the animations Claude wrote, timed to the words. One turn at a time: while a
// turn runs, nothing new is heard. The mute button stops listening. The dev
// button switches to dev mode, a separate conversation in which Anygoshi reads
// its own code and research and proposes specs. New conversation: Claude
// forgets everything, in both modes. Text goes to the drawer that slides
// out under the device.
import { moodBaseline } from '../mood';
import { type Moment, parseColor, type VoiceReply } from '../voice';
import type { Display } from './display';
import { emojiForeground, Foreground, prepareForeground } from './particles/foreground';
import { debugTurn } from './debug';
import { setParticleColor } from './particles/render';
import { VoiceListener } from './recording';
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
async function preparePicture(url: string, search: string): Promise<Form | undefined> {
  if (!url && !search) return undefined;
  try {
    const picture = await window.anygoshi.fetchImage(url, search);
    debugTurn({ picture: picture ? picture.source : 'falhou' });
    if (!picture) return undefined;
    const { bytes } = picture;
    const bitmap = await createImageBitmap(new Blob([bytes]));
    try {
      const form = await prepareForeground(bitmap);
      return form ? { form, label: 'imagem' } : undefined;
    } finally {
      bitmap.close();
    }
  } catch (error) {
    console.warn('Não foi possível usar a imagem.', url, search, error);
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

/** The score in order, always starting at the first word, in the form already shown. */
function score(reply: VoiceReply, shown: string): Moment[] {
  const moments = (Array.isArray(reply.moments) ? reply.moments : [])
    .filter(moment => moment && typeof moment.at_word === 'number' && moment.posture)
    .sort((a, b) => a.at_word - b.at_word);
  if (moments.length && moments[0].at_word > 0) moments.unshift({ ...moments[0], at_word: 0, animations: [], form: shown as Moment['form'], release: [] });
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
  const devButton = device.querySelector<HTMLButtonElement>('#dev-button')!;
  const text = drawer(device);

  function notify(message: string): void {
    text.say(message);
    text.close(4);
  }

  // Muted: the microphone is closed and nothing is heard, until pressed again.
  let muted = false;
  // Dev mode: turns go to the dev conversation, which has the local tools.
  let devMode = false;
  let turnRunning = false;
  // An emoji or picture the owner asked Anygoshi to become stays between turns.
  let held: { kind: string; key: string; form: Form } | undefined;
  const formKey = (reply: VoiceReply, kind: string) => kind === 'image' ? `${reply.image_url ?? ''}|${reply.image_search ?? ''}` : reply.emoji ?? '';

  /** Shows on the mute button whether Anygoshi is listening. */
  function showMuted(): void {
    microphone.dataset.state = muted ? 'muted' : 'live';
    microphone.setAttribute('aria-pressed', String(muted));
    const label = muted ? 'Microfone desligado. Clique para voltar a ouvir' : 'Ouvindo. Clique para silenciar';
    microphone.setAttribute('aria-label', label);
    microphone.title = label;
  }

  async function speak(reply: VoiceReply): Promise<void> {
    const moments = score(reply, held?.kind ?? 'body');
    const uses = (form: string) => moments.some(moment => moment.form === form);
    if (!held && !display.showingBeing) display.showBeing();
    // The picture already shown is reused, not searched again.
    const same = (kind: string) => held?.kind === kind && held.key === formKey(reply, kind) ? held.form : undefined;
    const [speech, picture] = await Promise.all([
      window.anygoshi.synthesize(reply),
      uses('image') ? same('image') ?? preparePicture(reply.image_url ?? '', reply.image_search ?? '') : undefined,
    ]);
    const emoji = same('emoji') ?? emojiForm(reply.emoji);

    const { starts } = wordStarts(reply.speech);
    let next = 0;
    let shape = held?.kind ?? 'body';
    let shown = held?.form;
    // When the particles became something else: a form needs time to gather and be recognized.
    let shapedAt = 0;
    function play(moment: Moment): void {
      display.perform(moment.posture, moment.gaze);
      if (moment.form !== shape) {
        if (moment.form === 'body') {
          display.showBeing();
          shape = 'body';
          shown = undefined;
        } else {
          // A picture that failed falls back to the emoji, and the other way around.
          const form = moment.form === 'image' ? picture ?? emoji : emoji ?? picture;
          if (form && display.transformInto(form.form, form.label)) {
            shape = moment.form;
            shown = form;
            shapedAt = performance.now();
          }
        }
      } else if (shape !== 'body') {
        // Another picture in the same form: change into it.
        const form = moment.form === 'image' ? picture ?? emoji : emoji ?? picture;
        if (form && form !== shown && display.transformInto(form.form, form.label)) {
          shown = form;
          shapedAt = performance.now();
        }
      }
      // Body animations only play while the particles are the body.
      // Let go of held shapes first, so a moment can go back and start something new.
      if (Array.isArray(moment.release) && moment.release.length) display.release(moment.release.map(String));
      if (shape === 'body') for (const animation of moment.animations ?? []) display.animate(animation);
    }

    // A color the owner asked for arrives as Anygoshi starts answering.
    const color = parseColor(reply.color);
    if (color) {
      setParticleColor(color, performance.now() / 1000);
      debugTurn({ color });
    }
    const reveal = text.reveal(reply.speech);
    display.setActivity('speaking');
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
      // A form the owner asked for stays; one shown along the way returns to the body.
      held = shape !== 'body' && shown && reply.keep_form ? { kind: shape, key: formKey(reply, shape), form: shown } : undefined;
      if (shape !== 'body' && !held) display.showBeing();
      if (reply.after) display.perform(reply.after);
    }
    text.close(3);
  }

  /** One whole turn: transcript, reply and speech. The listener is held meanwhile. */
  async function turn(wav: ArrayBuffer): Promise<void> {
    const before = display.takeIdleNote();
    await runTurn(() => window.anygoshi.converse(wav, devMode, before));
  }

  // Notes from the app (a spec finished implementing) wait for a quiet moment.
  const notes: string[] = [];
  function announceNext(): void {
    const note = notes.shift();
    if (note) void runTurn(() => window.anygoshi.announce(note));
  }
  window.anygoshi.onDevJob(note => {
    notes.push(note);
    if (!turnRunning) announceNext();
  });

  async function runTurn(ask: () => ReturnType<typeof window.anygoshi.converse>): Promise<void> {
    if (turnRunning) return;
    turnRunning = true;
    listener.hold();
    reset.disabled = true;
    try {
      display.hear(undefined);
      text.say('pensando…');
      display.setActivity('thinking');
      let result: Awaited<ReturnType<typeof window.anygoshi.converse>>;
      try {
        result = await ask();
      } finally {
        display.setActivity('idle');
      }
      const { transcript, reply, mood, notice } = result;
      if (mood) display.setMood(mood);
      debugTurn({ change: reply?.mood, timing: result.timing, picture: reply?.moments.some(moment => moment.form === 'image') ? 'buscando…' : 'nenhuma' });
      if (reply) {
        await speak(reply);
      } else {
        // A turn that failed leaves the body where it is: only "new conversation" resets it.
        notify(notice ?? `Ouvi: ${transcript}`);
      }
    } catch (error) {
      notify('Não foi possível processar a fala.');
      console.warn('Falha no turno de voz.', error);
    } finally {
      turnRunning = false;
      reset.disabled = false;
      listener.release();
      if (notes.length) announceNext();
    }
  }

  const listener = new VoiceListener({
    onSpeechStart() {
      if (!held && !display.showingBeing) display.showBeing();
      display.setActivity('listening');
      text.say('ouvindo…');
    },
    onLevel: level => display.hear(level),
    onUtterance(wav) {
      display.hear(undefined);
      void turn(wav);
    },
    onDiscard() {
      // Not a turn after all: what it was doing is no longer news.
      display.takeIdleNote();
      display.hear(undefined);
      display.setActivity('idle');
      text.close();
    },
  });

  async function listen(): Promise<void> {
    try {
      if (!await window.anygoshi.requestMicrophone()) throw new DOMException('', 'NotAllowedError');
      await listener.start();
      if (turnRunning) listener.hold();
    } catch (error) {
      muted = true;
      showMuted();
      const permissionDenied = error instanceof DOMException && error.name === 'NotAllowedError';
      notify(permissionDenied ? 'Permita o microfone nos Ajustes do Mac.' : 'Não foi possível abrir o microfone.');
      console.warn('Microfone indisponível.', error);
    }
  }

  microphone.addEventListener('click', () => {
    muted = !muted;
    showMuted();
    if (muted) {
      void listener.stop();
      display.hear(undefined);
      if (!turnRunning) display.setActivity('idle');
    } else {
      void listen();
    }
  });

  devButton.addEventListener('click', () => {
    devMode = !devMode;
    devButton.setAttribute('aria-pressed', String(devMode));
    const label = devMode ? 'Modo dev ligado. Clique para desligar' : 'Modo dev desligado. Clique para ligar';
    devButton.setAttribute('aria-label', label);
    devButton.title = label;
    notify(devMode ? 'Modo dev: posso olhar meu código.' : 'Modo normal.');
  });

  // While dev mode looks things up, the drawer says what it is reading.
  window.anygoshi.onDevProgress((tool, detail) => {
    const file = detail.split('/').pop() ?? detail;
    const doing: Record<string, string> = {
      list_files: 'olhando meus arquivos…',
      search: `procurando “${detail}”…`,
      read_file: `lendo ${file}…`,
      save_draft: 'guardando o rascunho…',
      implement_spec: 'mandando implementar…',
      propose_spec: 'escrevendo a proposta…',
    };
    text.say(doing[tool] ?? `${tool}…`);
  });

  showMuted();
  void listen();

  reset.addEventListener('click', async () => {
    await window.anygoshi.resetConversation();
    held = undefined;
    if (!display.showingBeing) display.showBeing();
    display.relax();
    display.forgetAnimations();
    display.setMood(moodBaseline);
    notify('Conversa nova.');
  });
  return notify;
}
