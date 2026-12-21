// Straightens a face for the recognizer: turned, scaled and moved so the eyes and the
// mouth always fall on the same places of a small square.
import { faceSize, type Landmark } from '../company/who';

interface Spot { x: number; y: number }

// Where SFace was trained to find the eyes and the middle of the mouth.
const places: Spot[] = [{ x: 38.29, y: 51.7 }, { x: 73.53, y: 51.5 }, { x: 56.14, y: 92.28 }];

const middle = (spots: Spot[]): Spot => ({
  x: spots.reduce((sum, spot) => sum + spot.x, 0) / spots.length,
  y: spots.reduce((sum, spot) => sum + spot.y, 0) / spots.length,
});

/** The turn, scale and move that best take the face's spots to their places; undefined without them. */
export function alignment(landmarks: Landmark[]): [number, number, number, number, number, number] | undefined {
  const eyes = landmarks.filter(mark => mark.type === 'eye' && mark.locations.length).map(mark => middle(mark.locations)).sort((a, b) => a.x - b.x);
  const mouth = landmarks.find(mark => mark.type === 'mouth' && mark.locations.length);
  if (eyes.length !== 2 || !mouth) return undefined;
  const from = [...eyes, middle(mouth.locations)];
  const a = middle(from);
  const b = middle(places);
  let along = 0, across = 0, spread = 0;
  from.forEach((spot, i) => {
    const x = spot.x - a.x, y = spot.y - a.y, u = places[i].x - b.x, v = places[i].y - b.y;
    along += x * u + y * v;
    across += x * v - y * u;
    spread += x * x + y * y;
  });
  if (!spread) return undefined;
  const c = along / spread, s = across / spread;
  return [c, s, -s, c, b.x - c * a.x + s * a.y, b.y - s * a.x - c * a.y];
}

let context: CanvasRenderingContext2D | undefined;

/** The straightened face as RGBA pixels. */
export function cropFace(image: CanvasImageSource, landmarks: Landmark[]): Uint8ClampedArray | undefined {
  const transform = alignment(landmarks);
  if (!transform) return undefined;
  if (!context) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = faceSize;
    context = canvas.getContext('2d', { willReadFrequently: true })!;
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, faceSize, faceSize);
  context.setTransform(...transform);
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, faceSize, faceSize).data;
}
