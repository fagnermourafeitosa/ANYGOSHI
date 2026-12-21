// The voice controls. The microphone listens all the time: each utterance, cut
// at a brief pause, goes to the main process for the transcript and Claude's
// reply, which is spoken while playing Claude's score: postures, gazes, forms and
// the animations Claude wrote, timed to the words. One turn at a time: while a
// turn runs, nothing new is heard. The mute button stops listening, and so do
// ten quiet seconds; seeing the owner come back opens it again. The dev
// button switches to dev mode, a separate conversation in which Anygoshi reads
// its own code and research and proposes specs. New conversation: Claude
// forgets everything, in both modes. Text goes to the drawer that slides
// out under the device.
import { skyForeground } from './sky';
import { type ClockChange, type EarlyReply, type Sky, type Moment, parseColor, type SavedForm, sentences, type VoiceReply, type VoiceTurn } from '../voice';
import type { Display } from './display';
import { emojiForeground, Foreground, prepareForeground } from './particles/foreground';
import { debugTurn } from './debug';
import { setParticleColor } from './particles/render';
import { keepInGallery, savedForeground } from './addons/gallery';
import { learnFace, takePhoto } from './camera';
import type { Arrival, KnownOwner } from '../company/who';
import { VoiceListener } from './recording';
import { playSpeech } from './speech';

// With nothing heard or said for this long, the microphone closes by itself,
// so a room full of other voices does not keep calling Claude.
const quietBeforeMute = 10_000;
// Having asked who they are, it waits longer for the answer.
const quietBeforeMuteWaiting = 60_000;

/** The first character when it is an emoji. */
function singleEmoji(text: string): string | undefined {
  const [first] = new Intl.Segmenter().segment(text.trim());
  return first && /\p{Extended_Pictographic}/u.test(first.segment) ? first.segment : undefined;
}

type Form = { form: Foreground; label: string };

// How long an emoji or picture stays before the body comes back: about 1.7 s for
// the particles to gather, and time to recognize it.
const minFormMs = 4_000;
// How long a picture shown in silence stays.
const glimpseMs = 7_000;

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
export interface VoiceControl {
  /** Shows a short message in the drawer. */
  notify(message: string): void;
  /**
   * Anygoshi speaks first, greeting the owner. False when the moment is not
   * free: muted, the owner talking, or a turn already running.
   */
  configure(settings: import('../usage').Settings): void;
  speakFirst(arrival: Arrival): boolean;
  /** Goes after something it wants from the owner, unless the moment is not free. */
  pursue(): void;
}

/** `onOwner`: the owner was just met, with what is now known of them. */
export function bindVoiceControl(display: Display, onOwner: (known: KnownOwner) => void, onLook: () => void): VoiceControl {
  const device = document.querySelector<HTMLElement>('.device')!;
  const microphone = device.querySelector<HTMLButtonElement>('#voice-button')!;
  const reset = device.querySelector<HTMLButtonElement>('#reset-button')!;
  const devButton = device.querySelector<HTMLButtonElement>('#dev-button')!;
  const text = drawer(device);

  /**
   * A notice (something failed, a mode changed): said out loud in a local line,
   * with no call to Claude, as soon as the moment is free. The text under the
   * device gets it too, though it is hidden now.
   */
  function notify(message: string): void {
    text.say(message);
    text.close(4);
    lines.push({ said: message });
    sayNext();
  }

  // Muted: the microphone is closed and nothing is heard, until pressed again.
  let muted = false;
  // Muted by itself after a quiet while, not by the owner: seeing the owner opens it again.
  let mutedByQuiet = false;
  let quietTimer: number | undefined;
  // It asked who they are.
  let waiting = false;
  // Dev mode: turns go to the dev conversation, which has the local tools.
  let devMode = false;
  let turnRunning = false;
  // The owner is talking (speech started, not yet a turn).
  let hearing = false;
  // An emoji or picture the owner asked Anygoshi to become stays between turns.
  let held: { kind: string; key: string; form: Form } | undefined;
  const formKey = (reply: Partial<EarlyReply>, kind: string) => kind === 'image' ? `${reply.image_url ?? ''}|${reply.image_search ?? ''}` : reply.emoji ?? '';

  /** Shows on the mute button whether Anygoshi is listening. */
  function showMuted(): void {
    microphone.dataset.state = muted ? 'muted' : 'live';
    microphone.setAttribute('aria-pressed', String(muted));
    const label = muted ? 'Microfone desligado. Clique para voltar a ouvir' : 'Ouvindo. Clique para silenciar';
    microphone.setAttribute('aria-label', label);
    microphone.title = label;
  }

  let playback: AbortController | undefined;
  let pending: ArrayBuffer | undefined;
  let interrupt = false;
  let wake = false;
  function configure(settings: import('../usage').Settings): void {
    interrupt = settings.interrupt;
    wake = Boolean(settings.wake);
    if (wake && mutedByQuiet) setMuted(false);
    waitForQuiet();
  }
  document.addEventListener('keydown', event => {
    if (event.code === 'Space' && playback && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      playback.abort();
      display.react('interrupted');
    }
  }, true);

  /**
   * Speaks a reply that may still be being written. The speech, the picture and
   * the emoji come first (`early`): the voice starts with the first sentence
   * while the rest is made. The moments come with the whole reply (`full`),
   * often after the voice started; the body catches up when they arrive.
   */
  async function speak(early: EarlyReply, full: Promise<VoiceReply | undefined>, keepShown = false): Promise<void> {
    const controller = playback = new AbortController();
    const { signal } = controller;
    const pieces = sentences(early.speech);
    // Asked for in order; the main process started them as soon as the speech was known.
    const voices = pieces.map(piece => window.anygoshi.synthesize(piece));
    for (const voice of voices) voice.catch(() => undefined);
    // A local line, or a reply about the photo on screen, leaves whatever is shown.
    if (!held && !keepShown && !display.showingBeing) display.showBeing();
    // The picture or emoji already shown is reused, not searched again.
    const same = (kind: string) => held?.kind === kind && held.key === formKey(early, kind) ? held.form : undefined;
    const emoji = same('emoji') ?? emojiForm(early.emoji);
    // The picture loads while Anygoshi speaks; a moment that needs it waits for it.
    let picture = same('image');
    let pictureLoading = !picture && Boolean(early.image_url || early.image_search);
    if (pictureLoading) {
      void preparePicture(early.image_url, early.image_search).then(form => {
        picture = form;
        pictureLoading = false;
        // Its silhouette is worked out now, not at the word that shows it.
        if (form) display.prepare(form.form);
      });
    }

    let reply: VoiceReply | undefined;
    let moments: Moment[] = [];
    const startedAs = held?.kind ?? 'body';
    const replied = full.then(whole => {
      reply = whole;
      moments = whole ? score(whole, startedAs) : [];
    });

    const { starts } = wordStarts(early.speech);
    let next = 0;
    let shape = held?.kind ?? 'body';
    let shown = held?.form;
    // When the particles became something else: a form needs time to gather and be recognized.
    let shapedAt = 0;
    const formFor = (kind: string) => kind === 'image' ? picture ?? emoji : emoji ?? picture;
    function play(moment: Moment): void {
      display.perform(moment.posture, moment.gaze);
      if (moment.form !== shape) {
        if (moment.form === 'body') {
          display.showBeing();
          shape = 'body';
          shown = undefined;
        } else {
          // A picture that failed falls back to the emoji, and the other way around.
          const form = formFor(moment.form);
          if (form && display.transformInto(form.form, form.label)) {
            shape = moment.form;
            shown = form;
            shapedAt = performance.now();
          }
        }
      } else if (shape !== 'body') {
        // Another picture in the same form: change into it.
        const form = formFor(moment.form);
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

    /**
     * Plays the moments due by `progress`. When the score arrives late, the
     * moments already past only let go of what they let go of and keep the
     * shapes they hold; the latest one plays in full.
     */
    function catchUp(progress: number): void {
      const due: Moment[] = [];
      while (next < moments.length && (starts[moments[next].at_word] ?? 1) <= progress) {
        const moment = moments[next];
        // A form that just appeared stays until it can be seen; the next moment waits for it.
        if (shape !== 'body' && moment.form !== shape && performance.now() - shapedAt < minFormMs) break;
        if (moment.form === 'image' && pictureLoading) break;
        due.push(moment);
        next++;
      }
      due.forEach((moment, index) => {
        if (index === due.length - 1) return play(moment);
        if (Array.isArray(moment.release) && moment.release.length) display.release(moment.release.map(String));
        if (shape === 'body') for (const animation of moment.animations ?? []) if (animation.hold) display.animate(animation);
      });
    }

    // A color the owner asked for arrives as Anygoshi starts answering.
    const color = parseColor(early.color);
    if (color) {
      setParticleColor(color, performance.now() / 1000);
      debugTurn({ color });
    }
    // Where each sentence starts in the speech, in the same measure as the words.
    let words = 0;
    const from = pieces.map(piece => {
      const start = starts[words] ?? 1;
      words += piece.split(/\s+/).filter(Boolean).length;
      return start;
    });
    const reveal = text.reveal(early.speech);
    const first = await voices[0];
    if (signal.aborted) { display.setActivity('idle'); return; }
    if (interrupt && !muted) listener.release();
    display.setActivity('speaking');
    device.classList.add('speaking');
    try {
      for (let index = 0; index < pieces.length; index++) {
        const bytes = index === 0 ? first : await voices[index];
        const start = from[index];
        const end = from[index + 1] ?? 1;
        if (signal.aborted) break;
        const { happy, excited } = display.state.mood;
        const rate = 1 + 0.055 * excited + 0.025 * happy + (/[!?]$/.test(pieces[index]) ? 0.018 : 0);
        await playSpeech(bytes, signal, rate, (level, local) => {
          const progress = start + (end - start) * local;
          catchUp(progress);
          display.setSpeech(level);
          reveal(progress);
        });
      }
    } finally {
      display.setSpeech(undefined);
      device.classList.remove('speaking');
      display.setActivity(hearing ? 'listening' : 'idle');
    }
    // The voice can end before the moments are written: they still play, at the end.
    await replied;
    while (!signal.aborted && next < moments.length) {
      catchUp(1);
      if (next < moments.length) await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (signal.aborted) {
      if (shape !== 'body' && !held) display.showBeing();
      text.close();
      return;
    }
    // A form the owner asked for stays; one shown along the way returns to the body once it was seen.
    const whole = reply as VoiceReply | undefined;
    held = shape !== 'body' && shown && whole?.keep_form ? { kind: shape, key: formKey(early, shape), form: shown } : undefined;
    if (shape !== 'body' && !held) {
      const left = minFormMs - (performance.now() - shapedAt);
      if (left > 0) await new Promise(resolve => setTimeout(resolve, left));
      display.showBeing();
    }
    if (whole?.after) display.perform(whole.after);
    text.close(3);
  }

  /** One whole turn: transcript, reply and speech. The listener is held meanwhile. */
  async function turn(wav: ArrayBuffer): Promise<void> {
    const before = display.takeIdleNote();
    await runTurn(async () => {
      const heard = await window.anygoshi.converse(wav, devMode, before);
      meeting = heard.meet === true;
      watchAfter = heard.watch === true;
      // Asked for a photo: Anygoshi looks, and Claude sees it with the words.
      return heard.look ? lookAtOwner(heard.transcript) : heard;
    });
  }

  // They just said who they are: once the answer is spoken, their face is learned.
  let meeting = false;
  // They asked to be looked at.
  let watchAfter = false;
  function meetOwner(): void {
    void runTurn(async () => {
      display.setActivity('listening');
      const { said, known } = await window.anygoshi.rememberFace(await learnFace());
      onOwner(known);
      return { transcript: '', said };
    });
  }

  // The owner's photo is on screen: this turn speaks over it instead of going back to the body.
  let photoShown = false;

  /** Shows the owner's photo, framed on the face, and keeps it in the gallery. */
  async function showOwnerPhoto(portrait: Blob): Promise<void> {
    const bitmap = await createImageBitmap(portrait);
    try {
      const form = await prepareForeground(bitmap);
      if (!form) return;
      photoShown = display.transformInto(form, 'você');
      await keepInGallery(form, true);
    } catch (error) {
      console.warn('Falha ao mostrar a foto.', error);
    } finally {
      bitmap.close();
    }
  }

  /** The owner asked for a photo: it goes to Claude with their words. */
  async function lookAtOwner(words: string): Promise<VoiceTurn> {
    try {
      const photo = await takePhoto();
      // The photo shows on screen while Anygoshi talks about it, and is kept in the gallery.
      if (photo.portrait) await showOwnerPhoto(photo.portrait);
      return await window.anygoshi.look(photo.jpeg, words);
    } catch (error) {
      console.warn('Falha ao tirar a foto.', error);
      return { transcript: words, notice: 'Não consegui usar a câmera.' };
    }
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

  // Until now the turn was local (transcribing, the addons); from here Claude answers, and it says so.
  window.anygoshi.onAsking(() => {
    if (!turnRunning || display.focused) return;
    text.say('[IA] pensando…');
    display.setActivity('asking');
  });
  window.anygoshi.onSearching(() => {
    if (turnRunning && !display.focused) display.react('searching');
  });

  // The early part of the reply being written, for the turn waiting for it.
  let onEarly: ((early: EarlyReply) => void) | undefined;
  window.anygoshi.onEarly(early => onEarly?.(early));

  async function runTurn(ask: () => ReturnType<typeof window.anygoshi.converse>): Promise<void> {
    if (turnRunning) return;
    turnRunning = true;
    // Holding drops whatever was half heard: left as hearing, it would never listen again.
    hearing = false;
    listener.hold();
    reset.disabled = true;
    try {
      display.hear(undefined);
      // Focusing, nothing goes to Claude: no thinking face.
      if (!display.focused) {
        text.say('pensando…');
        display.setActivity('thinking');
      }
      const early = new Promise<EarlyReply>(resolve => { onEarly = resolve; });
      const outcome = ask().then(result => ({ result }), (error: unknown) => ({ error }));
      // Speaking starts as soon as the speech is known, before the reply is whole.
      const first = await Promise.race([early, outcome.then(() => undefined)]);
      onEarly = undefined;
      const full = outcome.then(done => 'result' in done ? done.result.reply : undefined);
      // How the exchange made it feel shows in the body before the words.
      if (first?.feeling) display.feel(first.feeling);
      const speaking = first ? speak(first, full, photoShown) : undefined;

      // Attach an error handler before waiting for the rest of a long answer.
      speaking?.catch(() => undefined);
      const done = await outcome;
      let kept: SavedForm | undefined;
      let clockAfter: ClockChange | undefined;
      if ('error' in done) {
        if (!speaking) throw done.error;
        console.warn('A resposta falhou depois de começar a falar.', done.error);
      } else {
        const { transcript, reply, mood, notice } = done.result;
        if (reply) {
          kept = done.result.form;
          clockAfter = done.result.clock;
        }
        waiting = done.result.waiting === true;
        if (done.result.baseline) display.setBaseline(done.result.baseline);
        if (mood) display.setMood(mood);
        if (!first?.feeling && reply?.mood) display.feel(reply.mood);
        debugTurn({ change: reply?.mood, timing: done.result.timing, picture: reply?.moments.some(moment => moment.form === 'image') ? 'buscando…' : 'nenhuma' });
        if (!speaking) {
          if (done.result.said !== undefined) {
            // Answered locally by an addon: maybe a kept picture to become, a short line, or silence.
            if (done.result.form) await showSaved(done.result.form);
            if (done.result.glimpse) await glimpse(done.result.glimpse);
            const { clock, sky } = done.result;
            if (sky) showSky(sky);
            // Before the line, so the time is on screen while it is said.
            if (clock === 'glance') display.showClock();
            else if (clock) applyClock(clock);
            const shownAt = performance.now();
            if (done.result.said) await speak(localLine(done.result.said), Promise.resolve(undefined), true);
            else {
              display.setActivity('idle');
              // With a wake word the microphone hears everything; only without one is a lost phrase worth a reaction.
              if (done.result.unheard && !wake) display.react('unheard');
              text.close();
            }
            if (sky) await endSky(shownAt);
            if (clock === 'glance' && !display.clockKept) await endGlance(shownAt);
          } else if (reply) {
            await speak(reply, Promise.resolve(reply), photoShown);
          } else {
            // A turn that failed leaves the body where it is: only "new conversation" resets it.
            display.setActivity('idle');
            if (notice) {
              display.react('failed');
              notify(notice);
            }
          }
        }
      }
      if (speaking) await speaking;
      // A kept picture asked for in words only Claude understood comes once it has spoken.
      if (kept) await showSaved(kept);
      if (clockAfter === 'glance') {
        display.showClock();
        await endGlance(performance.now());
      } else if (clockAfter) applyClock(clockAfter);
    } catch (error) {
      display.setActivity('idle');
      display.react('failed');
      // A failing synthesizer cannot speak its own error.
      if (!playback) notify('Não foi possível processar a fala.');
      else text.close();
      console.warn('Falha no turno de voz.', error);
    } finally {
      onEarly = undefined;
      playback = undefined;
      photoShown = false;
      turnRunning = false;
      reset.disabled = false;
      if (held) display.clockKept = false;
      else if (!pending && !meeting) display.restoreClock();
      if (!hearing) listener.release();
      else display.setActivity('listening');
      waitForQuiet();
      if (watchAfter) {
        watchAfter = false;
        onLook();
      }
      if (meeting) {
        // What was said meanwhile waits: the face comes first, while they still look.
        meeting = false;
        meetOwner();
        return;
      }
      if (pending) {
        const wav = pending;
        pending = undefined;
        void turn(wav);
        return;
      }
      if (hearing) return;
      if (notes.length) announceNext();
      else sayNext();
    }
  }

  function applyClock(clock: ClockChange): void {
    held = undefined;
    if (clock === 'keep') display.keepClock();
    else display.releaseClock();
  }

  function showSky(sky: Sky): void {
    const form = skyForeground(sky);
    if (!form) return;
    held = undefined;
    display.transformInto(form.form, form.label);
  }

  /** The sky seen long enough, the body comes back; a kept clock returns from there. */
  async function endSky(shownAt: number): Promise<void> {
    const left = minFormMs - (performance.now() - shownAt);
    if (left > 0) await new Promise(resolve => setTimeout(resolve, left));
    display.showBeing();
  }

  /** The clock seen long enough to read, the body comes back. */
  async function endGlance(shownAt: number): Promise<void> {
    const left = minFormMs - (performance.now() - shownAt);
    if (left > 0) await new Promise(resolve => setTimeout(resolve, left));
    if (display.showingClock && !display.clockKept) display.showBeing();
  }

  /** Becomes a picture for a while, looking at the owner, without a word. */
  async function glimpse(search: string): Promise<void> {
    const picture = await preparePicture('', search);
    if (!picture || !display.transformInto(picture.form, picture.label)) return;
    display.setActivity('idle');
    await new Promise(resolve => setTimeout(resolve, glimpseMs));
    display.showBeing();
  }

  const showSaved = (saved: SavedForm) => savedForeground(saved)
    .then(form => { display.transformInto(form, saved.label); }, error => console.warn('Falha ao mostrar a foto.', error));

  // Lines the addons say on their own (a timer rang) wait for a free moment.
  const lines: { said: string; sky?: Sky }[] = [];
  const localLine = (speech: string): EarlyReply => ({ speech, emoji: '', image_url: '', image_search: '', color: '' });
  function sayNext(): void {
    if (turnRunning || hearing || !lines.length) return;
    const line = lines.shift()!;
    void runTurn(async () => ({ transcript: '', ...line }));
  }
  window.anygoshi.onAddonSay((said, sky) => {
    lines.push({ said, sky });
    sayNext();
  });

  const listener = new VoiceListener({
    onSpeechStart() {
      if (turnRunning && interrupt && playback) {
        playback.abort();
        display.react('interrupted');
      }
      hearing = true;
      window.clearTimeout(quietTimer);
      if (!held && !display.clockKept && !display.showingBeing) display.showBeing();
      display.setActivity('listening');
      text.say('ouvindo…');
    },
    onLevel: level => display.hear(level),
    onUtterance(wav) {
      hearing = false;
      display.hear(undefined);
      if (turnRunning) { pending = wav; listener.hold(); }
      else void turn(wav);
    },
    onDiscard() {
      hearing = false;
      waitForQuiet();
      setTimeout(sayNext, 0);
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
      if (muted) return;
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

  function setMuted(value: boolean): void {
    muted = value;
    showMuted();
    window.clearTimeout(quietTimer);
    if (muted) {
      hearing = false;
      pending = undefined;
      void listener.stop();
      display.hear(undefined);
      if (!turnRunning) display.setActivity('idle');
    } else {
      mutedByQuiet = false;
      void listen();
      waitForQuiet();
    }
  }

  /** After a quiet while with nothing heard or said, the microphone closes by itself. */
  function waitForQuiet(): void {
    window.clearTimeout(quietTimer);
    if (muted || wake) return;
    quietTimer = window.setTimeout(() => {
      if (muted || hearing || turnRunning) return waitForQuiet();
      setMuted(true);
      mutedByQuiet = true;
    }, waiting ? quietBeforeMuteWaiting : quietBeforeMute);
  }

  microphone.addEventListener('click', () => setMuted(!muted));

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
      glob: 'olhando meus arquivos…',
      grep: `procurando “${detail}”…`,
      read: `lendo ${file}…`,
      save_draft: 'guardando o rascunho…',
      implement_spec: 'mandando implementar…',
      propose_spec: 'escrevendo a proposta…',
    };
    text.say(doing[tool] ?? `${tool}…`);
  });

  showMuted();
  void listen();
  waitForQuiet();
  // What the body keeps from earlier conversations.
  void window.anygoshi.remembered().then(({ baseline, animations }) => {
    display.setBaseline(baseline);
    display.setMood(baseline);
    display.learnAnimations(animations);
  });
  // With DEBUG=1 and ANYGOSHI_TEST_QUESTIONS, a turn can be started from the
  // console without speaking: the main process answers the next test question.
  void window.anygoshi.debugMode().then(debug => {
    if (debug) Object.assign(window, { anygoshiTurn: () => turn(new ArrayBuffer(0)), anygoshiPursue: pursue });
  });

  reset.addEventListener('click', async () => {
    const baseline = await window.anygoshi.resetConversation();
    held = undefined;
    display.clockKept = false;
    if (!display.showingBeing) display.showBeing();
    display.relax();
    display.forgetAnimations();
    display.learnAnimations((await window.anygoshi.remembered()).animations);
    display.setBaseline(baseline);
    display.setMood(baseline);
    notify('Conversa nova.');
  });

  /** Local greeting without a photo. To an empty room the microphone stays closed. */
  function speakFirst(arrival: Arrival): boolean {
    if (muted && mutedByQuiet && !display.focused && arrival !== 'nobody') setMuted(false);
    if (muted || hearing || turnRunning || display.focused || document.querySelector('dialog[open]')) return false;
    void runTurn(() => window.anygoshi.greet(arrival));
    return true;
  }
  /** Goes after something it wants from the owner, when the moment is free. */
  function pursue(): void {
    if (muted && !mutedByQuiet) return;
    if (hearing || turnRunning || held || display.focused || document.querySelector('dialog[open]')) return;
    if (muted) setMuted(false);
    void runTurn(() => window.anygoshi.pursue());
  }
  return { notify, speakFirst, pursue, configure };
}
