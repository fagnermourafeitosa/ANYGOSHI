// The faces in a picture: found by the browser where it can (macOS Vision, through
// Chromium's FaceDetector), otherwise by the Mac, from a small copy of the picture.
import { finderSide, type FoundFace } from '../company/who';

declare class FaceDetector {
  constructor(options?: { fastMode?: boolean; maxDetectedFaces?: number });
  detect(image: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly; landmarks?: FoundFace['landmarks'] }[]>;
}

// The Mac's boxes are a little narrower than the browser's; standing in for it, they
// are widened to match, since a face's size tells how near someone is.
const widening = 1.06;

let detector: FaceDetector | undefined;
let context: CanvasRenderingContext2D | undefined;

/**
 * Up to three faces, in the picture's own pixels (`width` × `height`).
 * `thorough`: when the browser sees none, the Mac looks too. It finds faces against
 * the light that the browser misses.
 */
export async function findFaces(image: CanvasImageSource, width: number, height: number, thorough = false): Promise<FoundFace[]> {
  const standingIn = 'FaceDetector' in window;
  if (standingIn) {
    detector ??= new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
    const found = (await detector.detect(image)).map(({ boundingBox: { x, y, width, height }, landmarks }) => (
      { boundingBox: { x, y, width, height }, landmarks: landmarks ?? [] }));
    if (found.length || !thorough) return found;
  }
  context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const { canvas } = context;
  const scale = Math.min(1, finderSide / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const faces = await window.anygoshi.findFaces(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width);
  const wider = standingIn ? widening : 1;
  return faces.map(({ boundingBox: box, landmarks }) => ({
    boundingBox: {
      x: (box.x - box.width * (wider - 1) / 2) / scale, y: (box.y - box.height * (wider - 1) / 2) / scale,
      width: box.width * wider / scale, height: box.height * wider / scale,
    },
    landmarks: landmarks.map(({ type, locations }) => ({ type, locations: locations.map(({ x, y }) => ({ x: x / scale, y: y / scale })) })),
  }));
}
