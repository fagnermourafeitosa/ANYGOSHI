// Local inputs: pointer over the canvas, pasted text or images, and shortcuts.
import type { Display } from './display';
import type { Pointer } from './particles/presence';

/** Tracks the pointer in swarm coordinates. Returns a getter for the latest state. */
export function trackPointer(canvas: HTMLCanvasElement, display: Display): () => Pointer | undefined {
  let pointer: Pointer | undefined;
  const { swarm } = display;

  function track(event: PointerEvent): void {
    pointer = {
      x: event.offsetX * swarm.width / canvas.clientWidth,
      y: event.offsetY * swarm.height / canvas.clientHeight,
      pressed: canvas.hasPointerCapture(event.pointerId),
    };
  }

  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    track(event);
  });
  canvas.addEventListener('pointerenter', track);
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerleave', event => {
    if (!canvas.hasPointerCapture(event.pointerId)) pointer = undefined;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = undefined; });
  window.addEventListener('blur', () => { pointer = undefined; });
  return () => pointer;
}

/**
 * ⌘V / Ctrl+V   show the pasted image or text
 * ⇧⌘P / ⇧Ctrl+P  show the portrait
 * Space          next portrait expression
 * Esc            toggle between the clock and the portrait
 */
export function bindShortcuts(display: Display): void {
  document.addEventListener('paste', event => {
    const data = event.clipboardData;
    if (!data) return;
    const image = Array.from(data.files).find(file => file.type.startsWith('image/'));
    const text = data.getData('text/plain').trim();
    if (!image && !text) return;
    event.preventDefault();
    if (image) void display.showImage(image);
    else display.showText(text);
  });

  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'p' && (event.metaKey || event.ctrlKey) && event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) void display.showPortrait();
    } else if (event.code === 'Space' && display.hasPortrait && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) display.nextExpression();
    } else if (event.key === 'Escape') {
      if (display.showingClock) void display.showPortrait();
      else display.showClock();
    }
  });
}
