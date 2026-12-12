import './style.css';
import { font } from './particles/composition';
import { prepareForeground } from './particles/foreground';
import { Point } from './particles/shape';
import { Swarm } from './particles/swarm';

const canvas = document.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const displaySize = 294;
const swarm = new Swarm(displaySize, displaySize, 4200);
const palette = ['#dfa310', '#ffc20a', '#ffd310', '#ffe034', '#fff175'];
let pointer: Point | undefined;

function resize(): void {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
  context.setTransform(canvas.width / swarm.width, 0, 0, canvas.height / swarm.height, 0, 0);
}

function track(event: PointerEvent): void {
  pointer = {
    x: event.offsetX * swarm.width / canvas.clientWidth,
    y: event.offsetY * swarm.height / canvas.clientHeight,
  };
}

canvas.onpointerdown = event => {
  canvas.setPointerCapture(event.pointerId);
  track(event);
};
canvas.onpointermove = event => {
  if (canvas.hasPointerCapture(event.pointerId)) track(event);
};
canvas.onlostpointercapture = () => { pointer = undefined; };

function draw(seconds: number): void {
  context.clearRect(0, 0, swarm.width, swarm.height);
  const radius = Math.min(1.1, Math.max(0.68, swarm.spacing * 0.32));
  for (const particle of swarm.particles) {
    const light = Math.sin(seconds * particle.speed * 1.6 + particle.phase);
    context.fillStyle = palette[Math.round(2 + light * 1.8)];
    context.globalAlpha = particle.intensity;
    context.beginPath();
    context.arc(particle.x, particle.y, radius * particle.size * particle.radiusScale, 0, Math.PI * 2);
    context.fill();
  }
}

function bindContent(): void {
  let showingTime = true;
  let lastTime = '';
  let revision = 0;

  function refresh(): void {
    if (!showingTime) return;
    const now = new Date();
    const time = now.toTimeString().slice(0, 5);
    if (lastTime !== time) {
      swarm.show(time);
      canvas.setAttribute('aria-label', time);
      lastTime = time;
    }
  }

  document.addEventListener('paste', async event => {
    const data = event.clipboardData;
    if (!data) return;
    const image = Array.from(data.files).find(file => file.type.startsWith('image/'));
    const text = data.getData('text/plain').trim();
    if (!image && !text) return;
    event.preventDefault();
    const current = ++revision;
    let bitmap: ImageBitmap | undefined;
    try {
      if (image) bitmap = await createImageBitmap(image);
      if (current !== revision) return;
      const content = bitmap ? await prepareForeground(bitmap) : text;
      if (current !== revision || !content || !swarm.show(content)) return;
      showingTime = false;
      canvas.setAttribute('aria-label', bitmap ? 'Imagem' : text);
    } catch (error) {
      console.warn('Falha ao compor o conteúdo.', error);
    } finally {
      bitmap?.close();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    revision++;
    showingTime = true;
    lastTime = '';
    refresh();
  });

  refresh();
  setInterval(refresh, 250);
  document.addEventListener('visibilitychange', refresh);
}

async function start(): Promise<void> {
  try {
    await document.fonts.load(font);
  } catch (error) {
    console.warn('Usando a fonte do sistema.', error);
  }
  resize();
  bindContent();
  let previous = performance.now();
  function frame(now: number): void {
    if (canvas.width !== Math.round(canvas.clientWidth * devicePixelRatio)) resize();
    const elapsed = Math.max(0, Math.min(0.05, (now - previous) / 1000));
    previous = now;
    const steps = Math.ceil(elapsed * 60);
    for (let i = 0; i < steps; i++) swarm.step(elapsed / steps, pointer);
    draw(now / 1000);
    requestAnimationFrame(frame);
  }
  frame(previous);
  requestAnimationFrame(() => window.dispatchEvent(new Event('scene-ready')));
}

void start();
