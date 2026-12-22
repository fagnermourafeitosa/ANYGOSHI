// The particles' colors. A picture lends its own to the particles that form it;
// everything else (the body, the clock, text, the pomodoro's ring) takes them
// from a field of colors that drifts slowly over the screen, or the single color
// the owner asked for.
export type Rgb = [number, number, number];

// Neighbours blend well, and the last one meets the first.
const colors = ['#ffc400', '#ff6a1f', '#ff2f7d', '#a94dff', '#2f8dff', '#00e0a4'].map(hex);
/** The eyes stay in one light color, or they would be lost in the web around them. */
const eyeColor = hex('#ffe89a');

// How much a particle darkens or lightens as it twinkles, in five steps.
const twinkles = [-0.12, -0.04, 0, 0.1, 0.28];
// A picture's own colors move less, to stay true.
const ownTwinkles = [-0.06, 0, 0, 0.05, 0.12];

let chosen: Rgb | undefined;

function hex(value: string): Rgb {
  const number = parseInt(value.slice(1), 16);
  return [number >> 16, (number >> 8) & 255, number & 255];
}

/** Changes the color of everything that has none of its own: #rrggbb, or anything else for the original colors. */
export function setParticleColor(color: string): void {
  chosen = /^#[0-9a-f]{6}$/i.test(color) ? hex(color) : undefined;
}

/** The field's color at a place on a screen `size` wide, written into `out`. */
export function fieldColor(x: number, y: number, size: number, seconds: number, eye: boolean, out: Rgb): Rgb {
  const flat = chosen ?? (eye ? eyeColor : undefined);
  if (flat) {
    [out[0], out[1], out[2]] = flat;
    return out;
  }
  const along = (x * 0.75 + y * 0.6) / size + 0.1 * Math.sin(y / size * 5 + seconds * 0.23) + 0.08 * Math.sin(x / size * 6 - seconds * 0.17);
  const place = (((along * 1.35 + seconds * 0.018) % 1) + 1) % 1 * colors.length;
  const index = Math.floor(place) % colors.length;
  const next = colors[(index + 1) % colors.length];
  const amount = place - Math.floor(place);
  for (let channel = 0; channel < 3; channel++) out[channel] = colors[index][channel] + (next[channel] - colors[index][channel]) * amount;
  return out;
}

// Ready-made strings, five bits a channel: thousands are asked for on every frame.
const strings: string[] = [];

/** A CSS color for `rgb` at a twinkle step (0 to 4, 2 as it is). */
export function shade(rgb: Readonly<Rgb>, step: number, own = false): string {
  const amount = (own ? ownTwinkles : twinkles)[step];
  const channel = (value: number) => Math.min(31, Math.round((amount < 0 ? value * (1 + amount) : value + (255 - value) * amount) / 255 * 31));
  const r = channel(rgb[0]);
  const g = channel(rgb[1]);
  const b = channel(rgb[2]);
  return strings[r << 10 | g << 5 | b] ??= `rgb(${Math.round(r / 31 * 255)},${Math.round(g / 31 * 255)},${Math.round(b / 31 * 255)})`;
}

/**
 * A picture's colors for its particles, three bytes a pixel. Its light and dark
 * are already in how bright each particle shines, so here a color is freed from
 * its own darkness, which would dim it twice, and made a little stronger.
 */
export function pictureColors({ data, width, height }: ImageData, pixels: number[]): Uint8Array {
  const out = new Uint8Array(width * height * 3);
  for (const index of pixels) {
    const at = index * 4;
    const most = Math.max(data[at], data[at + 1], data[at + 2]);
    const middle = (data[at] + data[at + 1] + data[at + 2]) / 3;
    // The color of something nearly black is only noise.
    const strength = 1.35 * Math.min(1, most / 70);
    const values = [0, 1, 2].map(channel => Math.max(0, middle + (data[at + channel] - middle) * strength));
    const scale = (175 + 80 * most / 255) / Math.max(1, ...values);
    for (let channel = 0; channel < 3; channel++) out[index * 3 + channel] = most < 6 ? 175 : Math.min(255, values[channel] * scale);
  }
  return out;
}
