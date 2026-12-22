// A camera photo made to read in particles. The webcam sees the face small,
// darker than the clothes and the room, so the swarm forms a blurred torso.
// Framed close on the head and shoulders, with the light spread from the
// face's own shades and the rest dimmed, the features show. A person's picture
// from the web or pasted in is framed the same way.

import type { FoundFace } from '../company/who';
import { findFaces } from './find-faces';
import { type Foreground, prepareForeground } from './particles/foreground';

// The frame around the face, in face sizes: width, height, and how much above it.
const frameWidth = 2.1;
const frameHeight = 2.4;
const headroom = 0.5;
const outputWidth = 640;
// In a picture that is not the owner's photo, a face shorter than this part of it
// is not what the picture is about: a whole body, a crowd, a scene.
const leadingFace = 0.15;

const luma = (data: Uint8ClampedArray, i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];

/** A picture cut out for the swarm: framed on the face when it is one person's portrait. */
export async function pictureForeground(image: ImageBitmap): Promise<Foreground | undefined> {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // What comes already cut out stays as it was made.
  let opaque = true;
  for (let i = 3; i < data.length && opaque; i += 4) opaque = data[i] >= 128;
  const portrait = opaque ? await framePortrait(canvas, true).catch(() => undefined) : undefined;
  return portrait ?? prepareForeground(image);
}

/**
 * The photo framed on the largest face and cut out; undefined when no face is
 * found or, with `leading`, when the picture is not about one person's face.
 */
export async function framePortrait(photo: HTMLCanvasElement, leading = false): Promise<Foreground | undefined> {
  const faces = await findFaces(photo, photo.width, photo.height, true);
  if (leading && (faces.length !== 1 || faces[0].boundingBox.height < photo.height * leadingFace)) return undefined;
  const face = faces.reduce<FoundFace['boundingBox'] | undefined>(
    (best, { boundingBox }) => !best || boundingBox.width > best.width ? boundingBox : best, undefined);
  if (!face) return undefined;

  const w = Math.min(photo.width, face.width * frameWidth);
  const h = Math.min(photo.height, face.height * frameHeight);
  const x = Math.max(0, Math.min(photo.width - w, face.x + face.width / 2 - w / 2));
  const y = Math.max(0, Math.min(photo.height - h, face.y - face.height * headroom));
  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = Math.round(outputWidth * h / w);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(photo, x, y, w, h, 0, 0, canvas.width, canvas.height);

  // Cut out as the camera saw it: relit, the picture fools the model.
  const plain = await createImageBitmap(canvas);

  // The face in the framed picture.
  const scale = canvas.width / w;
  const fx = (face.x - x) * scale;
  const fy = (face.y - y) * scale;
  const fw = face.width * scale;
  const fh = face.height * scale;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;

  // Half equalized from the face's histogram, half only stretched to its darkest and
  // lightest shades, so they spread even when the room is dark.
  const histogram = new Float64Array(256);
  let total = 0;
  for (let row = Math.round(fy + fh * 0.15); row < fy + fh * 0.9; row++) {
    for (let column = Math.round(fx + fw * 0.15); column < fx + fw * 0.85; column++) {
      histogram[Math.round(luma(data, (row * canvas.width + column) * 4))]++;
      total++;
    }
  }
  if (!total) return undefined;
  const percentile = (fraction: number): number => {
    let count = 0;
    return histogram.findIndex(amount => (count += amount) >= total * fraction);
  };
  const dark = percentile(0.02) * 0.6;
  const light = Math.max(dark + 30, percentile(0.98));
  const curve = new Float64Array(256);
  let below = 0;
  for (let shade = 0; shade < 256; shade++) {
    below += histogram[shade];
    curve[shade] = 255 * (0.5 * below / total + 0.5 * Math.max(0, Math.min(1, (shade - dark) / (light - dark))));
  }

  // Away from the face the light fades, so the clothes do not outshine it.
  const cx = fx + fw / 2;
  const cy = fy + fh / 2;
  for (let row = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++) {
      const i = (row * canvas.width + column) * 4;
      const shade = luma(data, i);
      const dx = (column - cx) / (fw * 0.75);
      const dy = (row - cy) / (fh * 0.85);
      const away = Math.hypot(dx, dy);
      const fade = away <= 1 ? 1 : Math.max(0.35, 1 - (away - 1) * 0.5);
      const gain = shade > 0 ? curve[Math.round(shade)] / shade * fade : 0;
      data[i] = Math.min(255, data[i] * gain);
      data[i + 1] = Math.min(255, data[i + 1] * gain);
      data[i + 2] = Math.min(255, data[i + 2] * gain);
    }
  }
  ctx.putImageData(image, 0, 0);
  try {
    // The model may miss part of a face against the light; then the whole head is kept.
    return await prepareForeground(canvas, {
      cutFrom: plain,
      keep: { x: cx / canvas.width, y: (cy - fh * 0.08) / canvas.height, radiusX: fw * 0.5 / canvas.width, radiusY: fh * 0.66 / canvas.height },
    });
  } finally {
    plain.close();
  }
}
