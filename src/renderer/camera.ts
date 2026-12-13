// Where the person is: the camera, read a few times a second by the macOS face
// detector (Chromium's FaceDetector, enabled by the main process). Only the
// position of the largest face is used; no frame leaves this module.
import type { SeenFace } from './being';

declare class FaceDetector {
  constructor(options?: { fastMode?: boolean; maxDetectedFaces?: number });
  detect(image: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly }[]>;
}

const intervalMs = 150;

/**
 * Calls `onFace` with the face's position, or undefined when nobody is in view.
 * Resolves with a function that stops the camera. Rejects with `CameraDenied`
 * when macOS does not let the app use the camera.
 */
export class CameraDenied extends Error {}

export async function watchFace(onFace: (face: SeenFace | undefined) => void): Promise<() => void> {
  if (!('FaceDetector' in window)) throw new Error('Detector de rosto indisponível.');
  if (!await window.anygoshi.requestCamera()) throw new CameraDenied('Câmera bloqueada pelo macOS.');
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 320, height: 240, frameRate: 15 },
  });
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  // Without permission macOS opens the camera but never sends a frame.
  await Promise.race([
    video.play(),
    new Promise((_, reject) => setTimeout(() => reject(new CameraDenied('A câmera não enviou imagem.')), 5_000)),
  ]).catch(error => {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  });
  console.info('Câmera ligada para seguir o rosto.');

  const detector = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
  let stopped = false;
  let timer: number | undefined;

  async function detect(): Promise<void> {
    if (stopped) return;
    if (!document.hidden && video.videoWidth) {
      try {
        const faces = await detector.detect(video);
        const largest = faces.reduce<typeof faces[number] | undefined>(
          (best, face) => !best || face.boundingBox.width > best.boundingBox.width ? face : best, undefined);
        if (largest) {
          const { x, y, width, height } = largest.boundingBox;
          onFace({
            x: (x + width / 2) / video.videoWidth,
            y: (y + height / 2) / video.videoHeight,
            size: width / video.videoWidth,
          });
        } else {
          onFace(undefined);
        }
      } catch (error) {
        console.warn('Falha ao procurar o rosto.', error);
      }
    }
    timer = window.setTimeout(() => void detect(), intervalMs);
  }
  void detect();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
  };
}
