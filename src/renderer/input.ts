// Local inputs: pointer over the canvas, pasted text or images, and shortcuts.
import type { Display } from './display';
import { keepInGallery } from './addons/gallery';
import type { AnygoshiTriggers } from '../triggers';

export function bindSurface(canvas: HTMLCanvasElement, width: number, height: number, triggers: AnygoshiTriggers): void {
  let contact: number | undefined;
  const position = (event: PointerEvent) => ({
    x: event.offsetX * width / canvas.clientWidth,
    y: event.offsetY * height / canvas.clientHeight,
  });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || contact !== undefined) return;
    canvas.setPointerCapture(event.pointerId);
    contact = event.pointerId;
    triggers.beginTouch(position(event));
  });
  canvas.addEventListener('pointerenter', event => {
    if (contact === undefined) triggers.aimAt(position(event));
  });
  canvas.addEventListener('pointermove', event => {
    if (contact === event.pointerId) triggers.moveTouch(position(event));
    else if (contact === undefined) triggers.aimAt(position(event));
  });
  canvas.addEventListener('pointerleave', () => triggers.clearAim());
  function release(event: PointerEvent): void {
    if (contact !== event.pointerId) return;
    contact = undefined;
    triggers.endTouch();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  window.addEventListener('blur', () => {
    if (contact !== undefined && canvas.hasPointerCapture(contact)) canvas.releasePointerCapture(contact);
    contact = undefined;
  });
}

export function bindDesktopActivation(triggers: Pick<AnygoshiTriggers, 'activate' | 'deactivate'>): void {
  function sync(): void {
    if (!document.hidden && document.hasFocus()) triggers.activate();
    else triggers.deactivate();
  }
  window.addEventListener('focus', sync);
  window.addEventListener('blur', triggers.deactivate);
  window.addEventListener('pagehide', triggers.deactivate);
  document.addEventListener('visibilitychange', sync);
  sync();
}

/**
 * ⌘V / Ctrl+V   show the pasted image (and keep it, by name) or text
 * ⇧⌘P / ⇧Ctrl+P  show the portrait
 * Space          next portrait expression
 * Esc            toggle between the clock and the being
 */
export function bindShortcuts(display: Display): void {
  document.addEventListener('paste', event => {
    if (document.querySelector('dialog[open]')) return;
    const data = event.clipboardData;
    if (!data) return;
    const image = Array.from(data.files).find(file => file.type.startsWith('image/'));
    const text = data.getData('text/plain').trim();
    if (!image && !text) return;
    event.preventDefault();
    // A pasted picture is shown, then kept: the gallery asks who it is.
    if (image) void display.showImage(image).then(form => form && keepInGallery(form));
    else display.showText(text);
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (event.key.toLowerCase() === 'p' && (event.metaKey || event.ctrlKey) && event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) void display.showPortrait();
    } else if (event.code === 'Space' && display.hasPortrait && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) display.nextExpression();
    } else if (event.key === 'Escape') {
      if (display.showingClock) display.releaseClock();
      else display.keepClock();
    }
  });
}
