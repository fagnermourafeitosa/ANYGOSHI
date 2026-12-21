// Where the person is: the camera, read a few times a second by the face
// finder. It is on only when there is a reason: to see who is there when Anygoshi
// opens, or because the owner asked; the rest of the time it is off. The eyes follow
// the owner, or the largest face when the owner is not among them. To tell them
// apart, a small crop of the face goes to the main process now and then, is
// compared there and dropped. A whole frame leaves this module only as a photo
// the owner asked for, never for a greeting.
import type { Landmark, Sight, Who } from '../company/who';
import type { SeenFace } from './being';
import { Identity } from './company/identity';
import { cropFace } from './face-crop';
import { findFaces } from './find-faces';
import { framePortrait } from './photo-framing';

const intervalMs = 150;

export class CameraDenied extends Error {}

// The uninterrupted period of focus in which the camera may be used at all.
let session: AbortController | undefined;
// The camera on, following faces; and how to turn it on and off, once bound.
let watching: AbortController | undefined;
let watch: { start(): void; stop(): void } | undefined;
// Someone wants to know who is there.
let looking = false;
// The owner's face is known, so faces are worth comparing.
let recognizing = false;
const identity = new Identity<DetectedFace>();
// A face being learned: straightened crops of the largest one, until there are enough.
let learning: { crops: Uint8ClampedArray[]; last: number; finish(): void } | undefined;
const looksToLearn = 6;
const lookEveryMs = 350;
const learnForMs = 10_000;
// Whoever wanted to know who is there has their answer, or none, by then.
const lookForMs = 30_000;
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

/** Looks at the person in front for a few seconds, to learn their face. Turns the camera on for it; empty when it may not. */
export function learnFace(): Promise<Uint8ClampedArray[]> {
  if (!session || !watch || learning) return Promise.resolve([]);
  const turnOff = watch.stop;
  const { signal } = session;
  return new Promise(resolve => {
    const crops: Uint8ClampedArray[] = [];
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      learning = undefined;
      if (!looking) turnOff();
      resolve(crops);
    };
    const timer = window.setTimeout(finish, learnForMs);
    signal.addEventListener('abort', finish);
    learning = { crops, last: -Infinity, finish };
    watch?.start();
  });
}

const focused = () => !document.hidden && document.hasFocus();

// Both tracking and photos belong to the current uninterrupted period of focus.
export function bindCamera(onFace: OnFace, onError: (error: unknown) => void, onSight: (sight: Sight) => void = () => {}) {
  let enabled = false;
  let active = false;
  let restTimer: number | undefined;
  function turnOff(): void {
    if (!watching) return;
    watching.abort();
    watching = undefined;
    onFace(undefined);
  }
  function turnOn(): void {
    if (!session || watching) return;
    const mine = watching = new AbortController();
    void watchFace(mine.signal, onFace, onSight).catch(error => {
      if (mine.signal.aborted) return;
      turnOff();
      learning?.finish();
      onError(error);
    });
  }
  // Turned off on purpose, whoever was there is taken to stay.
  watch = { start: turnOn, stop() { identity.reset(); turnOff(); } };
  function stop(): void {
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
    if (looking && !watching) {
      turnOn();
      rest(lookForMs);
    }
  }
  /** Turns the camera off in a while, unless something else is asked of it. */
  function rest(afterMs = 0): void {
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(() => {
      looking = false;
      if (!learning) watch?.stop();
    }, afterMs);
  }
  return {
    setEnabled(value: boolean) { enabled = value; sync(); },
    setActive(value: boolean) { active = value; sync(); },
    /** Turns the camera on to see who is there, until `rest` or for half a minute at most. */
    look() { window.clearTimeout(restTimer); looking = true; sync(); if (watching) rest(lookForMs); },
    rest,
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
  signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  async function detect(): Promise<void> {
    if (signal.aborted) return;
    if (focused() && video.videoWidth) {
      try {
        const faces = await findFaces(video, video.videoWidth, video.videoHeight);
        if (signal.aborted || !focused()) return;
        const now = performance.now();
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
