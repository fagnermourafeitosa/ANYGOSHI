// Shared by the renderer, the main process and the segmentation worker.
export const inputSize = 320;

export interface SegmentRequest {
  id: number;
  pixels: Uint8ClampedArray;
}

export type SegmentResponse =
  | { id: number; mask: Uint8ClampedArray }
  | { id: number; error: string };
