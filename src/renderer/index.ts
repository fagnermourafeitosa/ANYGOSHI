import './style.css';
import { CameraDenied, watchFace } from './camera';
import { Display } from './display';
import { bindShortcuts, trackPointer } from './input';
import { font } from './particles/composition';
import { drawSwarm } from './particles/render';
import { startDebug } from './debug';
import { bindVoiceControl } from './voice-control';
import { bindCompany } from './company';
import { bindAddonViews } from './addons';

const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const display = new Display(label => canvas.setAttribute('aria-label', label));
// The corner signal: a dot while listening, "IA" while Claude answers.
const signal = document.querySelector<HTMLElement>('.signal')!;
display.onActivity = activity => { signal.dataset.state = activity; };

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
  const { notify, speakFirst } = bindVoiceControl(display);
  const ownerSeen = bindCompany(display, speakFirst);
  const paintAddons = bindAddonViews(display, document.querySelector<HTMLElement>('.addons')!);
  if (await window.anygoshi.debugMode()) startDebug(() => display.state);
  display.showBeing();
  watchFace(face => {
    display.see(face);
    ownerSeen(face !== undefined);
  }).catch(error => {
    console.warn('Câmera indisponível.', error);
    if (error instanceof CameraDenied) notify('Permita a câmera nos Ajustes do Mac para eu te olhar.');
  });
  setInterval(() => display.tick(), 250);
  document.addEventListener('visibilitychange', () => display.tick());

  let previous = performance.now();
  function frame(now: number): void {
    if (canvas.width !== Math.round(canvas.clientWidth * devicePixelRatio)) resize();
    const dt = Math.max(0, Math.min(0.05, (now - previous) / 1000));
    previous = now;
    display.step(dt, pointer(), reducedMotion.matches);
    drawSwarm(context, display.swarm, display.presence.breath, now / 1000);
    if (display.showingBeing) paintAddons(context, display.swarm.width);
    requestAnimationFrame(frame);
  }
  frame(previous);
  requestAnimationFrame(() => window.anygoshi.sceneReady());
}

void start();
