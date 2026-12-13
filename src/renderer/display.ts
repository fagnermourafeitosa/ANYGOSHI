// The display's public API. Inputs (keyboard, paste, voice, and future events)
// call these methods; nothing else touches the swarm directly.
import type { PortraitFrameId } from '../portrait-frames';
import { moods } from '../voice';
import { Content } from './particles/composition';
import { Foreground, prepareForeground } from './particles/foreground';
import { Pointer, Presence } from './particles/presence';
import { Swarm } from './particles/swarm';
import { Face, FaceTones, loadFrame, overlays, registerFrame, Tone, toneKey } from './portrait';

export const displaySize = 294;
const particleCount = 4200;

export class Display {
  readonly swarm = new Swarm(displaySize, displaySize, particleCount);
  readonly presence = new Presence();
  private clockVisible = true;
  private clockText = '';
  // Bumped by every request so a slow image or portrait load never overrides a newer one.
  private revision = 0;
  private face?: Face;
  // Prepared once; switching back from another form is then instant.
  private portrait?: { neutral: Foreground; tones: FaceTones };

  constructor(private readonly announce: (label: string) => void) {}

  get showingClock(): boolean {
    return this.clockVisible;
  }

  get hasPortrait(): boolean {
    return !!this.face;
  }

  showClock(): void {
    this.revision++;
    this.face = undefined;
    this.presence.active = false;
    this.clockVisible = true;
    this.clockText = '';
    this.tick();
  }

  /** Redraws the clock when the minute changes. Call it periodically. */
  tick(): void {
    if (!this.clockVisible) return;
    const time = new Date().toTimeString().slice(0, 5);
    if (time === this.clockText) return;
    this.swarm.show(time);
    this.announce(time);
    this.clockText = time;
  }

  showText(text: string): void {
    this.revision++;
    this.show(text, text);
  }

  /** Turns into a prepared cut-out (an emoji or a photo, see `prepareForm`). */
  transformInto(form: Foreground, label: string): boolean {
    this.revision++;
    return this.show(form, `Forma · ${label}`);
  }

  /** Cuts the subject out of a photo (or uses its transparency) and forms it. */
  async showImage(image: Blob): Promise<void> {
    const current = ++this.revision;
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(image);
      if (current !== this.revision) return;
      const foreground = await prepareForeground(bitmap);
      if (foreground && current === this.revision) this.show(foreground, 'Imagem');
    } catch (error) {
      console.warn('Falha ao compor a imagem.', error);
    } finally {
      bitmap?.close();
    }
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

  /** Holds a mood on the portrait (see `moods`), when a portrait is showing. */
  setExpression(mood: string): void {
    this.face?.setMood(mood);
  }

  nextExpression(): void {
    this.face?.nextMood();
  }

  /** Loudness of the speech playing now, or undefined when silent. Moves the mouth. */
  setSpeech(level: number | undefined): void {
    this.face?.setSpeech(level);
  }

  step(dt: number, pointer: Pointer | undefined, reducedMotion: boolean): void {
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

  private show(content: Content, label: string): boolean {
    if (!this.swarm.show(content)) return false;
    this.face = undefined;
    this.clockVisible = false;
    // Only photos breathe and look at the pointer.
    this.presence.active = typeof content === 'object';
    this.announce(label);
    return true;
  }
}
