// Where the person is: the camera, read a few times a second by the macOS face
// detector (Chromium's FaceDetector, enabled by the main process). Only the
// position of the largest face is used. A frame leaves this module only as a
// photo the owner asked for, never for a greeting.
import type { SeenFace } from './being';
import { framePortrait } from './photo-framing';

declare class FaceDetector {
  constructor(options?: { fastMode?: boolean; maxDetectedFaces?: number });
  detect(image: CanvasImageSource): Promise<{ boundingBox: DOMRectReadOnly }[]>;
}

const intervalMs = 150;

export class CameraDenied extends Error {}

let session: AbortController | undefined;
const focused = () => !document.hidden && document.hasFocus();

// Both tracking and photos belong to the current uninterrupted period of focus.
export function bindCamera(onFace: (face?: SeenFace) => void, onError: (error: unknown) => void) {
  let enabled = false;
  let active = false;
  function stop(): void {
    session?.abort();
    session = undefined;
    onFace(undefined);
  }
  function sync(): void {
    if (!enabled || !active || !focused()) return stop();
    if (session) return;
    session = new AbortController();
    const { signal } = session;
    void watchFace(signal, onFace).catch(error => {
      if (!signal.aborted) onError(error);
    });
  }
  return {
    setEnabled(value: boolean) { enabled = value; sync(); },
    setActive(value: boolean) { active = value; sync(); },
  };
}

async function openVideo(signal: AbortSignal, constraints: MediaTrackConstraints) {
  signal.throwIfAborted();
  const allowed = await window.anygoshi.requestCamera();
  signal.throwIfAborted();
  if (!focused() || !allowed) throw new CameraDenied('Câmera indisponível.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: constraints });
  const video = document.createElement('video');
  function close(): void {
    signal.removeEventListener('abort', close);
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  }
  signal.addEventListener('abort', close, { once: true });
  let timeout: number | undefined;
  try {
    // getUserMedia may resolve after blur or after a later focus session starts.
    signal.throwIfAborted();
    if (!focused()) throw new CameraDenied('Janela inativa.');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await Promise.race([
      video.play(),
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(new CameraDenied('A câmera não enviou imagem.')), 5000);
      }),
    ]);
    signal.throwIfAborted();
    return { video, close };
  } catch (error) {
    close();
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function watchFace(signal: AbortSignal, onFace: (face?: SeenFace) => void): Promise<void> {
  if (!('FaceDetector' in window)) throw new Error('Detector de rosto indisponível.');
  const detector = new FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
  const { video } = await openVideo(signal, { width: 320, height: 240, frameRate: 15 });
  let timer: number | undefined;
  signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  async function detect(): Promise<void> {
    if (signal.aborted) return;
    if (focused() && video.videoWidth) {
      try {
        const faces = await detector.detect(video);
        if (signal.aborted || !focused()) return;
        const largest = faces.reduce<typeof faces[number] | undefined>(
          (best, face) => !best || face.boundingBox.width > best.boundingBox.width ? face : best, undefined);
        if (largest && largest.boundingBox.width >= video.videoWidth * 0.12) {
          const { x, y, width, height } = largest.boundingBox;
          onFace({
            x: (x + width / 2) / video.videoWidth,
            y: (y + height / 2) / video.videoHeight,
            size: width / video.videoWidth,
          });
        } else onFace(undefined);
      } catch (error) {
        if (!signal.aborted) console.warn('Falha ao procurar o rosto.', error);
      }
    }
    if (!signal.aborted) timer = window.setTimeout(() => void detect(), intervalMs);
  }
  void detect();
}

// A photo is sharper than the face tracking needs, and still small to send.
const photoWidth = 1024;

/** One photo from the camera: whole, for Claude, and framed on the face, to form. */
export interface Photo {
  jpeg: Uint8Array;
  portrait?: Blob;
}

/** Takes one photo from the camera. */
export async function takePhoto(): Promise<Photo> {
  if (!session || !focused()) throw new CameraDenied('Ative a janela para tirar uma foto.');
  const { signal } = session;
  const { video, close } = await openVideo(signal, { width: 1280, height: 720 });
  const canvas = document.createElement('canvas');
  try {
    // The first frames come out dark while the camera adjusts its exposure.
    await new Promise(resolve => setTimeout(resolve, 600));
    signal.throwIfAborted();
    if (!focused()) throw new CameraDenied('Janela inativa.');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
  } finally {
    close();
  }
  const scale = Math.min(1, photoWidth / canvas.width);
  const small = document.createElement('canvas');
  small.width = Math.round(canvas.width * scale);
  small.height = Math.round(canvas.height * scale);
  small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
  const blob = await new Promise<Blob | null>(resolve => small.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('Foto vazia.');
  const photo = { jpeg: new Uint8Array(await blob.arrayBuffer()), portrait: await framePortrait(canvas).catch(() => undefined) };
  signal.throwIfAborted();
  return photo;
}
