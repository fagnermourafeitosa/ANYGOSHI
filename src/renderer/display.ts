// The display's public API. Inputs (keyboard, paste, voice, and future events)
// call these methods; nothing else touches the swarm directly.
import type { PortraitFrameId } from '../portrait-frames';
import { type Animation, type Gaze, type KnownAnimation, moods, type Posture } from '../voice';
import type { Mood } from '../mood';
import { Activity, Being, SeenFace } from './being';
import { Content } from './particles/composition';
import { Foreground, prepareForeground } from './particles/foreground';
import { pictureForeground } from './photo-framing';
import type { AnygoshiTriggers, SurfacePoint } from '../triggers';
import { SurfaceInput } from './surface-input';
import type { Trigger, TriggerDetail } from './reactions/reaction';
import { Presence } from './particles/presence';
import { Swarm } from './particles/swarm';
import { Face, FaceTones, loadFrame, overlays, registerFrame, Tone, toneKey } from './portrait';

export const displaySize = 294;
const particleCount = 4200;

export class Display implements AnygoshiTriggers {
  readonly swarm = new Swarm(displaySize, displaySize, particleCount);
  readonly presence = new Presence();
  readonly being = new Being(this.swarm.particles, displaySize, displaySize);
  private readonly input = new SurfaceInput();
  private beingVisible = false;
  // Seconds the body still has before its particles fly off to a new form: time to close the eyes.
  private leaving = 0;
  private clockVisible = true;
  private clockText = '';
  /** The owner asked it to stay as the clock: it speaks with its body and then goes back to it. */
  clockKept = false;
  // Bumped by every request so a slow image or portrait load never overrides a newer one.
  private revision = 0;
  private face?: Face;
  // Prepared once; switching back from another form is then instant.
  private portrait?: { neutral: Foreground; tones: FaceTones };

  constructor(private readonly announce: (label: string) => void) {}

  async bindHabits(): Promise<void> {
    this.being.setHabits(await window.anygoshi.habits());
    this.being.onPlay = game => {
      void window.anygoshi.play(game).then(habits => this.being.setHabits(habits))
        .catch(() => console.warn('Não foi possível guardar a preferência.'));
    };
  }

  activate(): void {
    this.tick();
    if (this.beingVisible) this.being.activate();
  }

  deactivate(): void { this.input.cancel(); }
  beginTouch(point: SurfacePoint): void { this.input.beginTouch(point); }
  moveTouch(point: SurfacePoint): void { this.input.moveTouch(point); }
  endTouch(): void { this.input.endTouch(); }
  aimAt(point: SurfacePoint): void { this.input.aimAt(point); }
  clearAim(): void { this.input.clearAim(); }

  get showingClock(): boolean {
    return this.clockVisible;
  }

  get hasPortrait(): boolean {
    return !!this.face;
  }

  get showingBeing(): boolean {
    return this.beingVisible;
  }

  /** Anygoshi's own body: the core with eyes. Its home form. */
  showBeing(): void {
    this.revision++;
    this.face = undefined;
    this.clockVisible = false;
    this.presence.active = false;
    if (this.leaving > 0) {
      // The particles had not left yet: it simply stays.
      this.leaving = 0;
      this.being.stay();
    } else if (!this.beingVisible) {
      this.being.stopAnimations();
      this.swarm.release();
      this.being.enter();
    }
    this.beingVisible = true;
    this.announce('Anygoshi');
  }

  /** Names what the display is showing, for screen readers (and the demo's captions). */
  label(text: string): void {
    this.announce(text);
  }

  showClock(): void {
    this.revision++;
    this.face = undefined;
    this.leaveBody();
    this.presence.active = false;
    this.clockVisible = true;
    this.clockText = '';
    this.tick();
  }

  /** Stays as the clock until released. */
  keepClock(): void {
    this.clockKept = true;
    this.showClock();
  }

  /** The clock is no longer wanted: back to the body. */
  releaseClock(): void {
    this.clockKept = false;
    if (this.clockVisible) this.showBeing();
  }

  /** After speaking with its body, it is the clock again when it was asked to stay so. */
  restoreClock(): void {
    if (this.focused) this.clockKept = false;
    else if (this.clockKept && this.beingVisible) this.showClock();
  }

  /** Redraws the clock when the minute changes. Call it periodically. */
  tick(): void {
    if (!this.clockVisible) return;
    const time = new Date().toTimeString().slice(0, 5);
    if (time === this.clockText) return;
    this.swarm.show(time, this.leaving > 0);
    this.announce(time);
    this.clockText = time;
  }

  showText(text: string): void {
    this.revision++;
    this.show(text, text);
  }

  /** Turns into a prepared cut-out (an emoji or a photo, see voice-control). */
  transformInto(form: Foreground, label: string): boolean {
    this.revision++;
    return this.show(form, `Forma · ${label}`);
  }

  /** Cuts the subject out of a photo (or uses its transparency) and forms it. Resolves with the cut-out shown. */
  async showImage(image: Blob): Promise<Foreground | undefined> {
    const current = ++this.revision;
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(image);
      if (current !== this.revision) return undefined;
      const foreground = await pictureForeground(bitmap);
      if (foreground && current === this.revision && this.show(foreground, 'Imagem')) return foreground;
    } catch (error) {
      console.warn('Falha ao compor a imagem.', error);
    } finally {
      bitmap?.close();
    }
    return undefined;
  }

  /**
   * Forms the neutral portrait, then prepares every mood found on disk, each
   * with its mouth shapes and closed eyes layered on top.
   */
  async showPortrait(mood?: string): Promise<void> {
    const current = ++this.revision;
    if (this.portrait) {
      if (this.show(this.portrait.neutral, 'Retrato')) this.startFace(this.portrait.tones, mood);
      return;
    }
    const frames = new Map<PortraitFrameId, ImageBitmap>();
    try {
      const original = await loadFrame('neutro');
      if (!original) return;
      frames.set('neutro', original);
      const neutral = await prepareForeground(original);
      if (!neutral || current !== this.revision || !this.show(neutral, 'Retrato')) return;

      for (const id of [...moods, ...overlays.map(overlay => overlay.id)]) {
        if (frames.has(id)) continue;
        try {
          const frame = await loadFrame(id);
          if (frame) frames.set(id, frame);
        } catch (error) {
          console.warn('Falha ao carregar um frame do retrato.', id, error);
        }
        if (current !== this.revision) return;
      }

      const tones: FaceTones = new Map([['neutro', undefined]]);
      for (const faceMood of moods) {
        let face = neutral;
        let base: Tone;
        if (faceMood !== 'neutro') {
          const frame = frames.get(faceMood);
          if (!frame) continue;
          face = registerFrame(neutral, frame, 'face');
          base = this.swarm.prepareTone(face);
          if (!base) continue;
          tones.set(faceMood, base);
        }
        for (const { id, region } of overlays) {
          const frame = frames.get(id);
          if (!frame) continue;
          // Mouth shapes are subtle; exaggerate them so they read in particles.
          const tone = this.swarm.prepareTone(registerFrame(face, frame, region), region === 'mouth' ? 1.7 : 1, base);
          if (tone) tones.set(toneKey(faceMood, id), tone);
          // Yield so the swarm keeps animating while the faces are prepared.
          await new Promise(requestAnimationFrame);
          if (current !== this.revision) return;
        }
      }

      this.portrait = { neutral, tones };
      this.startFace(tones, mood);
    } catch (error) {
      console.warn('Falha ao carregar o retrato.', error);
    } finally {
      for (const frame of frames.values()) frame.close();
    }
  }

  /** Holds a mood (see `moods`) on the portrait, when it is showing. */
  setExpression(mood: string): void {
    this.face?.setMood(mood);
  }

  nextExpression(): void {
    this.face?.nextMood();
  }

  /** One moment of Claude's score for the being: posture and gaze. */
  perform(posture: Posture, gaze: Gaze = 'you'): void {
    this.being.setPose(posture);
    this.being.lookTo(gaze);
  }

  /** What the being was doing on its own when the owner last started talking, once. */
  takeIdleNote(): string | undefined {
    return this.being.takeIdleNote();
  }

  /** Lets go of held animations by name; "*" lets go of all. */
  release(names: string[]): void {
    this.being.releaseAnimations(names);
  }

  /** Runs an animation Claude wrote for the body (see animation-worker.ts). */
  animate(animation: Animation): void {
    this.being.animate(animation);
  }

  /** Forgets the animations Claude named, for a new conversation. */
  forgetAnimations(): void {
    this.being.forgetAnimations();
  }

  /** The mood and activity now, for the debug panel. */
  get state(): { mood: Mood; activity: Activity } {
    return { mood: this.being.currentMood, activity: this.being.currentActivity };
  }

  /** Anygoshi's mood after a reply; the being shows it in its reflexes. */
  setMood(mood: Mood): void {
    this.being.setMood(mood);
  }

  /** While focusing (an addon holds the conversation), the body keeps still and quiet. */
  setFocus(focus: boolean): void {
    this.being.setFocus(focus);
  }

  /** True while an addon holds the conversation. */
  get focused(): boolean {
    return this.being.focused;
  }

  /** While an addon needs the screen, the body shrinks to the middle. */
  setCompact(compact: boolean): void {
    this.being.setCompact(compact);
  }

  /** How much it misses the owner, 0 to 1. */
  setLonging(level: number): void {
    this.being.setLonging(level);
  }

  /** The owner came back into view after a while. */
  meetOwner(longing: number): void {
    this.being.meetOwner(longing);
  }

  /** Something happened that the body may answer (see reactions/). */
  react(trigger: Trigger, detail?: TriggerDetail): void {
    this.being.react(trigger, detail);
  }

  /** How a reply moved the mood: the body shows the strongest change at once. */
  feel(change: Partial<Mood>): void {
    this.being.feel(change);
  }

  /** Its resting mood, where the feelings settle. */
  setBaseline(baseline: Mood): void {
    this.being.setBaseline(baseline);
  }

  /** Animations it made in earlier conversations, to reuse by name. */
  learnAnimations(animations: KnownAnimation[]): void {
    this.being.learnAnimations(animations);
  }

  /** The being back to its neutral posture. */
  relax(): void {
    this.being.relax();
  }

  /** What the being is doing: idle, listening, thinking or speaking. */
  /** Told whenever the activity changes (the corner signal follows it). */
  onActivity?: (activity: Activity) => void;

  setActivity(activity: Activity): void {
    this.being.setActivity(activity);
    this.onActivity?.(activity);
  }

  /** Loudness of the speech playing now, or undefined when silent. */
  setSpeech(level: number | undefined): void {
    this.being.setSpeech(level);
    this.face?.setSpeech(level);
  }

  /** Loudness of the person's voice while listening, or undefined. */
  hear(level: number | undefined): void {
    this.being.hear(level);
  }

  /** Where the person's face is in the camera, or undefined when out of view. */
  see(face: SeenFace | undefined): void {
    this.being.see(face);
  }

  step(dt: number, reducedMotion: boolean): void {
    if (dt <= 0) return;
    const pointer = this.input.sample();
    if (this.beingVisible || this.leaving > 0) {
      const steps = Math.ceil(dt * 60);
      for (let i = 0; i < steps; i++) this.being.step(dt / steps, pointer, reducedMotion);
      this.swarm.spacing += (2.6 - this.swarm.spacing) * (1 - Math.exp(-4 * dt));
      if (this.leaving > 0) {
        this.leaving -= dt;
        // Handed over as they look now, eyes closed.
        if (this.leaving <= 0) this.swarm.carry();
      }
      return;
    }
    if (!reducedMotion) this.face?.step(dt);
    // Substeps keep the simulation stable when a frame takes longer than usual.
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) {
      const influence = this.presence.step(dt / steps, pointer, reducedMotion);
      this.swarm.step(dt / steps, influence);
    }
  }

  private startFace(tones: FaceTones, mood?: string): void {
    const base = this.swarm.photoTone;
    if (!base) return;
    this.face = new Face(
      tones,
      base,
      light => this.swarm.setTone(light),
      label => this.announce(`Retrato · ${label}`),
    );
    if (mood) this.face.setMood(mood);
  }

  /** The body starts to leave for another form. True when it was the body. */
  private leaveBody(): boolean {
    const was = this.beingVisible || this.leaving > 0;
    if (this.beingVisible) {
      this.leaving = 0.26;
      this.being.leave();
    }
    this.beingVisible = false;
    return was;
  }

  /** Works out a picture's silhouette ahead of the moment it is shown. */
  prepare(form: Foreground): void {
    this.swarm.prepare(form);
  }

  private show(content: Content, label: string): boolean {
    if (!this.swarm.show(content, this.beingVisible || this.leaving > 0)) return false;
    this.face = undefined;
    this.leaveBody();
    this.clockVisible = false;
    // Only photos breathe and look at the pointer.
    this.presence.active = typeof content === 'object';
    this.announce(label);
    return true;
  }
}
