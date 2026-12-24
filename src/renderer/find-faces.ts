// The faces in a picture, found by the main process (YuNet) from a small copy of it.
import { finderSide, type FoundFace } from '../company/who';

// The finder's boxes hug the face; the sizes that tell how near someone is, and how
// a portrait is framed, were set on slightly wider ones.
const widening = 1.06;

let context: CanvasRenderingContext2D | undefined;

/** Up to three faces, in the picture's own pixels (`width` × `height`). */
export async function findFaces(image: CanvasImageSource, width: number, height: number): Promise<FoundFace[]> {
  context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const { canvas } = context;
  const scale = Math.min(1, finderSide / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const faces = await window.anygoshi.findFaces(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width);
  return faces.map(({ boundingBox: box, landmarks }) => ({
    boundingBox: {
      x: (box.x - box.width * (widening - 1) / 2) / scale, y: (box.y - box.height * (widening - 1) / 2) / scale,
      width: box.width * widening / scale, height: box.height * widening / scale,
    },
    landmarks: landmarks.map(({ type, locations }) => ({ type, locations: locations.map(({ x, y }) => ({ x: x / scale, y: y / scale })) })),
  }));
}
