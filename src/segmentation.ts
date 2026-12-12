export const segmentChannel = 'segment-foreground';
export const inputSize = 320;

export interface SegmentRequest {
  id: number;
  pixels: Uint8ClampedArray;
}

export type SegmentResponse =
  | { id: number; mask: Uint8ClampedArray }
  | { id: number; error: string };
