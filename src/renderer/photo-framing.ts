// A camera photo made to read in particles. The webcam sees the face small,
// darker than the clothes and the room, so the swarm forms a blurred torso.
// Framed close on the head and shoulders, with the light spread from the
// face's own shades and the rest dimmed, the features show.

declare class FaceDetector {
  constructor(options?: { fastMode?: boolean; maxDetectedFaces?: number });
  detect(image: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly }[]>;
}

// The frame around the face, in face sizes: width, height, and how much above it.
const frameWidth = 2.1;
const frameHeight = 2.4;
const headroom = 0.5;
const outputWidth = 640;

const luma = (data: Uint8ClampedArray, i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];

/** The photo framed on the largest face, as a JPEG; undefined when no face is found. */
export async function framePortrait(photo: HTMLCanvasElement): Promise<Blob | undefined> {
  if (!('FaceDetector' in window)) return undefined;
  const faces = await new FaceDetector({ maxDetectedFaces: 3 }).detect(photo);
  const face = faces.reduce<DOMRectReadOnly | undefined>(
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

  // The face in the framed picture.
  const scale = canvas.width / w;
  const fx = (face.x - x) * scale;
  const fy = (face.y - y) * scale;
  const fw = face.width * scale;
  const fh = face.height * scale;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;

  // Half equalized from the face's histogram, half as it was, so its shades spread.
  const histogram = new Float64Array(256);
  let total = 0;
  for (let row = Math.round(fy + fh * 0.15); row < fy + fh * 0.9; row++) {
    for (let column = Math.round(fx + fw * 0.15); column < fx + fw * 0.85; column++) {
      histogram[Math.round(luma(data, (row * canvas.width + column) * 4))]++;
      total++;
    }
  }
  if (!total) return undefined;
  const curve = new Float64Array(256);
  let below = 0;
  for (let shade = 0; shade < 256; shade++) {
    below += histogram[shade];
    curve[shade] = 255 * (0.5 * below / total + 0.5 * shade / 255);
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
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob ?? undefined), 'image/jpeg', 0.9));
}
