// Who is in view, shared by the main process and the renderer.

/** Side of the aligned face crop the recognizer reads, in pixels. */
export const faceSize = 112;

/** Longest side of the picture the Mac looks for faces in, when the body's browser cannot. */
export const finderSide = 320;

export interface Landmark { type: string; locations: { x: number; y: number }[] }

/** A face found in a picture, in its pixels. */
export interface FoundFace {
  boundingBox: { x: number; y: number; width: number; height: number };
  landmarks: Landmark[];
}

/** Whose face is in view, once settled; undefined while it is not sure. */
export type Who = 'owner' | 'stranger' | undefined;

/** What the camera shows, as told to the main process. */
export const sights = ['owner', 'stranger', 'nobody'] as const;
export type Sight = typeof sights[number];

/**
 * How Anygoshi speaks first: `introduce` when it has no owner yet, `someone`
 * when faces cannot be told apart.
 */
export const arrivals = ['introduce', 'owner', 'stranger', 'unsure', 'nobody', 'someone'] as const;
export type Arrival = typeof arrivals[number];

/** What the renderer needs to know about the owner; the face itself stays in the main process. */
export interface KnownOwner {
  name?: string;
  /** Their face is kept. */
  face: boolean;
  /** Faces can be told apart: the model is installed. */
  available: boolean;
}

/** Mean similarity from which a face is the owner's, and below which it is someone else's. */
export const sameFace = 0.4;
export const otherFace = 0.28;
