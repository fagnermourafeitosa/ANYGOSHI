declare module '*.css';

declare module 'bitmap-sdf' {
  export default function sdf(
    source: ImageData,
    options: { channel: number; cutoff: number; radius: number },
  ): Float32Array;
}

interface Window {
  anygoshi: import('../ipc').AnygoshiBridge;
}
