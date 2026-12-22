// Where the person is: the camera, read a few times a second by the face
// finder. It is on while the window is in focus and the owner's setting allows it.
// The eyes follow the owner, or the largest face when the owner is not among them.
// To tell them apart, a small crop of the face goes to the main process now and
// then, is compared there and dropped. A whole frame leaves this module only as a photo
// the owner asked for, never for a greeting.
import type { Landmark, Sight, Who } from '../company/who';
import type { SeenFace } from './being';
import { Identity } from './company/identity';
import { cropFace } from './face-crop';
import { findFaces } from './find-faces';
import type { Foreground } from './particles/foreground';
import { framePortrait } from './photo-framing';

const intervalMs = 150;
// When the browser sees no face, the Mac looks too: on every sample while someone was
// just there, and only now and then in an empty room, to spare the processor.
const justSeenMs = 3_000;
const emptyLookMs = 900;
// A camera that did not open is tried again: the screen may only just be reaching the Mac.
const retryMs = 1_500;
const failuresToTell = 3;

export class CameraDenied extends Error {}

// The uninterrupted period of focus in which the camera may be used at all.
let session: AbortController | undefined;
// The camera on, following faces.
let watching: AbortController | undefined;
// The owner's face is known, so faces are worth comparing.
let recognizing = false;
const identity = new Identity<DetectedFace>();
// A face being learned: straightened crops of the largest one, until there are enough.
let learning: { crops: Uint8ClampedArray[]; last: number; finish(): void } | undefined;
const looksToLearn = 6;
const lookEveryMs = 350;
const learnForMs = 10_000;
// Smaller than this share of the picture, a face has too few pixels to learn.
const learnableSize = 0.14;

interface DetectedFace extends SeenFace { landmarks: Landmark[] }

/** What a camera sample showed: the face to look at and whose it is. */
export type OnFace = (face?: SeenFace, who?: Who) => void;

/** Starts or stops telling the owner's face from others. */
export function setRecognizing(value: boolean): void {
  recognizing = value;
  identity.reset();
}

/** Looks at the person in front for a few seconds, to learn their face. Empty when the camera is off. */
export function learnFace(): Promise<Uint8ClampedArray[]> {
  if (!session || !watching || learning) return Promise.resolve([]);
  const { signal } = session;
  return new Promise(resolve => {
    const crops: Uint8ClampedArray[] = [];
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      learning = undefined;
      resolve(crops);
    };
    const timer = window.setTimeout(finish, learnForMs);
    signal.addEventListener('abort', finish);
    learning = { crops, last: -Infinity, finish };
  });
}

const focused = () => !document.hidden && document.hasFocus();

// Both tracking and photos belong to the current uninterrupted period of focus.
export function bindCamera(onFace: OnFace, onError: (error: unknown) => void, onSight: (sight: Sight) => void = () => {}) {
  let enabled = false;
  let active = false;
  let failures = 0;
  let retry: number | undefined;
  function turnOff(): void {
    if (!watching) return;
    watching.abort();
    watching = undefined;
    onFace(undefined);
  }
  function turnOn(): void {
    if (!session || watching) return;
    const mine = watching = new AbortController();
    void watchFace(mine.signal, onFace, onSight).then(() => { failures = 0; }, error => {
      if (mine.signal.aborted) return;
      turnOff();
      learning?.finish();
      failures++;
      // The person said no: asking again would not change that.
      const refused = error instanceof DOMException && error.name === 'NotAllowedError';
      if (refused || failures === failuresToTell) onError(error);
      if (!refused) retry = window.setTimeout(sync, retryMs * Math.min(failures, 10));
    });
  }
  function stop(): void {
    window.clearTimeout(retry);
    failures = 0;
    const interrupted = watching !== undefined;
    session?.abort();
    session = undefined;
    turnOff();
    // Interrupted while looking, whoever was there is no longer known to be.
    if (identity.reset() && interrupted) onSight('nobody');
  }
  function sync(): void {
    if (!enabled || !active || !focused()) return stop();
    session ??= new AbortController();
    turnOn();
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

async function watchFace(signal: AbortSignal, onFace: OnFace, onSight: (sight: Sight) => void): Promise<void> {
  const { video } = await openVideo(signal, { width: 640, height: 480, frameRate: 15 });
  let timer: number | undefined;
  let seenAt = -Infinity;
  let lookedAt = -Infinity;
  signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  async function detect(): Promise<void> {
    if (signal.aborted) return;
    if (focused() && video.videoWidth) {
      try {
        const started = performance.now();
        const thorough = started - seenAt < justSeenMs || started - lookedAt >= emptyLookMs;
        if (thorough) lookedAt = started;
        const faces = await findFaces(video, video.videoWidth, video.videoHeight, thorough);
        if (signal.aborted || !focused()) return;
        const now = performance.now();
        if (faces.length) seenAt = now;
        const near = faces.map(({ boundingBox: { x, y, width, height }, landmarks }): DetectedFace => ({
          x: (x + width / 2) / video.videoWidth,
          y: (y + height / 2) / video.videoHeight,
          size: width / video.videoWidth,
          landmarks,
        })).filter(face => face.size >= 0.12);
        const { face, who } = identity.update(near, now / 1000);
        onFace(face && { x: face.x, y: face.y, size: face.size }, recognizing ? who : undefined);
        if (learning && face && face.size >= learnableSize && now - learning.last >= lookEveryMs) {
          const crop = cropFace(video, face.landmarks);
          if (crop) {
            learning.last = now;
            learning.crops.push(crop);
            if (learning.crops.length >= looksToLearn) learning.finish();
          }
        }
        if (recognizing) {
          for (const { id, face: other } of identity.due(near, now / 1000)) {
            const crop = cropFace(video, other.landmarks);
            if (!crop) { identity.score(id, undefined); continue; }
            void window.anygoshi.identifyFace(crop).then(score => identity.score(id, score), error => {
              identity.score(id, undefined);
              console.warn('Falha ao comparar o rosto.', error);
            });
          }
          const sight = identity.news(now / 1000);
          if (sight) onSight(sight);
        }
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
  portrait?: Foreground;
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
