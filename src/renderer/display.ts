// The display's public API. Inputs (keyboard, paste, voice, and future events)
// call these methods; nothing else touches the swarm directly.
import { Content, Painter } from './particles/composition';
import { prepareForeground } from './particles/foreground';
import { Pointer, Presence } from './particles/presence';
import { Swarm } from './particles/swarm';
import { expressions, loadFrame, PortraitPlayback, PortraitPose, registerFrame } from './portrait';

export const displaySize = 294;
const particleCount = 4200;

const moon: Painter = context => {
  const center = context.canvas.width / 2;
  context.beginPath();
  context.arc(center, center, 83, 0, Math.PI * 2);
  context.fill();
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  context.arc(center + 33, center - 19, 76, 0, Math.PI * 2);
  context.fill();
};

export class Display {
  readonly swarm = new Swarm(displaySize, displaySize, particleCount);
  readonly presence = new Presence();
  private showingClock = true;
  private clockText = '';
  // Bumped by every request so a slow image or portrait load never overrides a newer one.
  private revision = 0;
  private playback?: PortraitPlayback;

  constructor(private readonly announce: (label: string) => void) {}

  get hasPortrait(): boolean {
    return !!this.playback;
  }

  showClock(): void {
    this.revision++;
    this.playback = undefined;
    this.presence.active = false;
    this.showingClock = true;
    this.clockText = '';
    this.tick();
  }

  /** Redraws the clock when the minute changes. Call it periodically. */
  tick(): void {
    if (!this.showingClock) return;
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

  showMoon(): void {
    this.revision++;
    this.show(moon, 'Lua');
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
   * Forms the neutral portrait, then loads every expression found on disk and
   * cycles through them, returning to neutral between each one.
   */
  async showPortrait(expression?: string): Promise<void> {
    const current = ++this.revision;
    let original: ImageBitmap | undefined;
    try {
      original = await loadFrame('neutro');
      if (!original || current !== this.revision) return;
      const neutral = await prepareForeground(original);
      if (!neutral || current !== this.revision || !this.show(neutral, 'Retrato · neutro')) return;

      const poses: PortraitPose[] = [];
      for (const { id, label, region, hold } of expressions) {
        let frame: ImageBitmap | undefined;
        try {
          frame = await loadFrame(id);
          if (current !== this.revision) return;
          if (!frame) continue;
          // Mouth shapes are subtle; exaggerate them so they read in particles.
          const contrast = region === 'mouth' ? 1.7 : 1;
          const tone = this.swarm.prepareTone(registerFrame(neutral, frame, region), contrast);
          if (tone) poses.push({ label, hold, tone });
        } catch (error) {
          console.warn('Falha ao carregar uma expressão do retrato.', id, error);
        } finally {
          frame?.close();
        }
      }
      if (current !== this.revision || !poses.length) return;
      this.playback = new PortraitPlayback(poses, pose => {
        this.swarm.setTone(pose.tone, pose.hold < 0.4 ? 0.07 : 0.18);
        this.announce(`Retrato · ${pose.label}`);
      });
      if (expression) this.playback.select(expression);
    } catch (error) {
      console.warn('Falha ao carregar o retrato.', error);
    } finally {
      original?.close();
    }
  }

  /** Jumps the portrait to an expression by label, when a portrait is showing. */
  setExpression(label: string): void {
    this.playback?.select(label);
  }

  nextExpression(): void {
    this.playback?.advance();
  }

  step(dt: number, pointer: Pointer | undefined, reducedMotion: boolean): void {
    if (!reducedMotion) this.playback?.step(dt);
    // Substeps keep the simulation stable when a frame takes longer than usual.
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) {
      const influence = this.presence.step(dt / steps, pointer, reducedMotion);
      this.swarm.step(dt / steps, influence);
    }
  }

  private show(content: Content, label: string): boolean {
    if (!this.swarm.show(content)) return false;
    this.playback = undefined;
    this.showingClock = false;
    // Only photos breathe and look at the pointer.
    this.presence.active = typeof content === 'object';
    this.announce(label);
    return true;
  }
}
