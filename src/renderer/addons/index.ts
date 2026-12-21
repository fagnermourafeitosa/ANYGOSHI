// The addons on screen. Each view (view.ts) may write a line in the strip at
// the bottom of the screen and paint on the screen in the particles' style;
// while one needs room, the body shrinks to the middle. While an addon holds
// the conversation, the body also keeps still and quiet.
import type { AddonView } from '../../ipc';
import type { Display } from '../display';
import { pomodoroView } from './pomodoro-view';
import { remindersView } from './reminders-view';
import type { AddonViewPart } from './view';

/** Every addon view, top to bottom. */
const views: readonly AddonViewPart[] = [pomodoroView, remindersView];

/** Binds the views; returns the painter to call every frame, after the particles. */
export function bindAddonViews(display: Display, strip: HTMLElement): (context: CanvasRenderingContext2D, size: number) => void {
  let view: AddonView = { holding: false, addons: {} };
  const lines = new Map<string, HTMLElement>();

  function write(): void {
    const now = Date.now();
    for (const part of views) {
      const state = view.addons[part.name];
      let line = lines.get(part.name);
      if (state === undefined || !part.line) {
        line?.remove();
        lines.delete(part.name);
        continue;
      }
      if (!line) {
        line = document.createElement('p');
        line.className = `addon addon-${part.name}`;
        lines.set(part.name, line);
        strip.append(line);
      }
      part.line(line, state, now);
    }
    strip.hidden = lines.size === 0;
  }

  function show(next: AddonView): void {
    view = next;
    display.setFocus(view.holding);
    display.setCompact(views.some(part => view.addons[part.name] !== undefined && (part.compact?.(view.addons[part.name]) ?? false)));
    write();
  }

  window.anygoshi.onAddonView(show);
  void window.anygoshi.addonView().then(show);
  setInterval(write, 500);

  return (context, size) => {
    const now = Date.now();
    for (const part of views) {
      const state = view.addons[part.name];
      if (state !== undefined) part.paint?.(context, state, now, size);
    }
  };
}
