// The skies the body can become, drawn as cut-outs for the swarm to form.
import type { Sky } from '../voice';
import { inputSize } from '../segmentation';
import { bounded, type Foreground } from './particles/foreground';

const names: Record<Sky, string> = { sun: 'sol', moon: 'lua', cloud: 'nuvem', rain: 'chuva', storm: 'tempestade', snow: 'neve', fog: 'neblina' };

export function skyForeground(sky: Sky): { form: Foreground; label: string } | undefined {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = inputSize;
  const context = canvas.getContext('2d')!;
  // Drawn on a 100 × 100 square.
  context.scale(inputSize / 100, inputSize / 100);
  const paint = (color: string) => { context.fillStyle = context.strokeStyle = color; };
  context.lineCap = 'round';
  const disc = (x: number, y: number, radius: number) => { context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.fill(); };
  const line = (width: number, ...points: [number, number][]) => {
    context.lineWidth = width;
    context.beginPath();
    points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
    context.stroke();
  };
  /** A cloud whose flat bottom is at `base`. */
  const cloud = (base: number, color = '#dfe8f7') => {
    paint(color);
    disc(29, base - 13, 13);
    disc(46, base - 25, 19);
    disc(68, base - 16, 16);
    context.fillRect(29, base - 14, 40, 14);
  };
  if (sky === 'sun') {
    paint('#ffd21f');
    disc(50, 50, 20);
    paint('#ff9d2e');
    for (let ray = 0; ray < 8; ray++) {
      const angle = ray * Math.PI / 4;
      line(6, [50 + Math.cos(angle) * 30, 50 + Math.sin(angle) * 30], [50 + Math.cos(angle) * 41, 50 + Math.sin(angle) * 41]);
    }
  } else if (sky === 'moon') {
    paint('#fff0b8');
    disc(50, 50, 34);
    context.globalCompositeOperation = 'destination-out';
    disc(66, 40, 29);
  } else if (sky === 'cloud') cloud(70);
  else {
    cloud(56, sky === 'storm' ? '#8f93c9' : sky === 'rain' ? '#b9c9e6' : undefined);
    paint({ rain: '#3f9dff', storm: '#ffd83a', snow: '#c9f0ff', fog: '#b7c3d6' }[sky]);
    if (sky === 'rain') for (const [x, y] of [[32, 66], [50, 66], [68, 66], [41, 81], [59, 81]]) line(5, [x, y], [x - 4, y + 9]);
    if (sky === 'storm') {
      context.beginPath();
      for (const [x, y] of [[54, 60], [38, 80], [48, 80], [42, 97], [64, 74], [53, 74], [62, 60]]) context.lineTo(x, y);
      context.fill();
    }
    if (sky === 'snow') for (const [x, y] of [[32, 68], [50, 68], [68, 68], [41, 83], [59, 83]]) disc(x, y, 4);
    if (sky === 'fog') for (const [y, from, to] of [[66, 22, 70], [77, 32, 80], [88, 22, 64]]) line(5, [from, y], [to, y]);
  }
  const form = bounded(canvas, 1);
  return form && { form, label: names[sky] };
}
