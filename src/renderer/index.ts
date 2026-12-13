import './style.css';
import { Display } from './display';
import { bindShortcuts, trackPointer } from './input';
import { font } from './particles/composition';
import { drawSwarm } from './particles/render';
import { bindVoiceControl } from './voice-control';

const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const display = new Display(label => canvas.setAttribute('aria-label', label));

function resize(): void {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
  const { width, height } = display.swarm;
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
}

async function start(): Promise<void> {
  try {
    await document.fonts.load(font);
  } catch (error) {
    console.warn('Usando a fonte do sistema.', error);
  }
  resize();

  const pointer = trackPointer(canvas, display);
  bindShortcuts(display);
  bindVoiceControl(display);
  // The clock shows while the portrait loads, and stays if there is no portrait on disk.
  display.showClock();
  void display.showPortrait();
  setInterval(() => display.tick(), 250);
  document.addEventListener('visibilitychange', () => display.tick());

  let previous = performance.now();
  function frame(now: number): void {
    if (canvas.width !== Math.round(canvas.clientWidth * devicePixelRatio)) resize();
    const dt = Math.max(0, Math.min(0.05, (now - previous) / 1000));
    previous = now;
    display.step(dt, pointer(), reducedMotion.matches);
    drawSwarm(context, display.swarm, display.presence.breath, now / 1000);
    requestAnimationFrame(frame);
  }
  frame(previous);
  requestAnimationFrame(() => window.anygoshi.sceneReady());
}

void start();
