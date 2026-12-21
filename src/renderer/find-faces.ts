// The faces in a picture: found by the browser where it can (macOS Vision, through
// Chromium's FaceDetector), otherwise by the Mac, from a small copy of the picture.
import { finderSide, type FoundFace } from '../company/who';

declare class FaceDetector {
  constructor(options?: { fastMode?: boolean; maxDetectedFaces?: number });
  detect(image: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly; landmarks?: FoundFace['landmarks'] }[]>;
}

let detector: FaceDetector | undefined;
let context: CanvasRenderingContext2D | undefined;

/** Up to three faces, in the picture's own pixels (`width` × `height`). */
export async function findFaces(image: CanvasImageSource, width: number, height: number): Promise<FoundFace[]> {
  if ('FaceDetector' in window) {
    detector ??= new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
    return (await detector.detect(image)).map(({ boundingBox: { x, y, width, height }, landmarks }) => (
      { boundingBox: { x, y, width, height }, landmarks: landmarks ?? [] }));
  }
  context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const { canvas } = context;
  const scale = Math.min(1, finderSide / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const faces = await window.anygoshi.findFaces(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width);
  return faces.map(({ boundingBox: box, landmarks }) => ({
    boundingBox: { x: box.x / scale, y: box.y / scale, width: box.width / scale, height: box.height / scale },
    landmarks: landmarks.map(({ type, locations }) => ({ type, locations: locations.map(({ x, y }) => ({ x: x / scale, y: y / scale })) })),
  }));
}
