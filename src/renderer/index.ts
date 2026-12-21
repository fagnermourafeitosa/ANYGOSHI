import type { PlaceAnswer } from '../location';
import './style.css';
import { bindPreferences } from './preferences';
import { CameraDenied, bindCamera } from './camera';
import { Display } from './display';
import { bindDesktopActivation, bindShortcuts, bindSurface } from './input';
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

/** Tells where this device is when Anygoshi needs it; the first time, the browser asks the owner. */
function answerPlace(): void {
  const answer = (value: PlaceAnswer) => void window.anygoshi.located(value).catch(() => console.warn('Localização não entregue.'));
  window.anygoshi.onLocate(() => {
    if (!navigator.geolocation) return answer('unavailable');
    void navigator.permissions?.query({ name: 'geolocation' }).then(({ state }) => { if (state === 'prompt') answer('asking'); }, () => undefined);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => answer({ latitude: Math.round(coords.latitude * 100) / 100, longitude: Math.round(coords.longitude * 100) / 100 }),
      error => {
        console.warn('Localização indisponível.', error.message);
        answer('unavailable');
      },
      { maximumAge: 30 * 60_000, timeout: 10_000 },
    );
  });
}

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

  bindSurface(canvas, display.swarm.width, display.swarm.height, display);
  bindShortcuts(display);
  const { notify, speakFirst, pursue, configure } = bindVoiceControl(display, known => company.setKnown(known), () => company.lookAgain());
  const known = await window.anygoshi.knownOwner();
  const camera = bindCamera((face, who) => {
    display.see(face);
    company.sample(face !== undefined, who);
  }, error => {
    console.warn('Câmera indisponível.', error);
    if (error instanceof CameraDenied) notify('Permita a câmera nos Ajustes do Mac para eu te olhar.');
  }, sight => { void window.anygoshi.sight(sight).catch(() => {}); });
  const company = bindCompany(display, known, speakFirst, pursue);
  const paintAddons = bindAddonViews(display, document.querySelector<HTMLElement>('.addons')!);
  if (await window.anygoshi.debugMode()) {
    startDebug(() => display.state);
    // In debug, the display's methods can be called from the console or a test, as any adapter would.
    Object.assign(window, { anygoshiDisplay: display });
  }
  answerPlace();
  display.showBeing();
  void display.bindHabits().catch(() => console.warn('Hábitos indisponíveis.'));
  await bindPreferences(settings => {
    configure(settings);
    camera.setEnabled(settings.camera);
  }, known => company.setKnown(known));
  setInterval(() => display.tick(), 250);
  bindDesktopActivation({
    activate() { display.activate(); camera.setActive(true); },
    deactivate() { camera.setActive(false); display.deactivate(); },
  });

  let previous = performance.now();
  function frame(now: number): void {
    if (canvas.width !== Math.round(canvas.clientWidth * devicePixelRatio)) resize();
    const dt = Math.max(0, Math.min(0.05, (now - previous) / 1000));
    previous = now;
    display.step(dt, reducedMotion.matches);
    drawSwarm(context, display.swarm, display.presence.breath, now / 1000);
    if (display.showingBeing) paintAddons(context, display.swarm.width);
    requestAnimationFrame(frame);
  }
  frame(previous);
  requestAnimationFrame(() => window.anygoshi.sceneReady());
}

void start();
