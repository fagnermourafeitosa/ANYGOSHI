// How bridge values cross the remote link as JSON. Bytes (the recording, speech,
// pixels, photos) travel as tagged base64 and come back as the same type, so the
// main process validates them exactly as it does values from Electron's IPC.

/** Remote-only channel: whether a remote page is on screen. */
export const remoteVisible = 'remote:visible';

const views = { Uint8Array, Uint8ClampedArray, Int16Array, Float32Array } as const;
type ViewName = keyof typeof views;
type Tagged = { $bytes: string; type: ViewName | 'ArrayBuffer' };

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  let text = '';
  for (let start = 0; start < bytes.length; start += 0x8000) text += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(text);
}

/** Always a fresh, unshared buffer: Node's Buffer may sit inside a shared pool. */
function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') return Uint8Array.from(Buffer.from(text, 'base64'));
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encode(value: unknown): unknown {
  if (value instanceof ArrayBuffer) return { $bytes: toBase64(new Uint8Array(value)), type: 'ArrayBuffer' } satisfies Tagged;
  if (ArrayBuffer.isView(value)) {
    // Node's Buffer (and any other view) arrives as a plain Uint8Array.
    const name = Object.hasOwn(views, value.constructor.name) ? value.constructor.name as ViewName : 'Uint8Array';
    return { $bytes: toBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)), type: name } satisfies Tagged;
  }
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)]));
  }
  return value;
}

export function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === 'object') {
    const { $bytes, type } = value as Partial<Tagged>;
    if (typeof $bytes === 'string' && type) {
      const bytes = fromBase64($bytes);
      if (type === 'ArrayBuffer') return bytes.buffer;
      if (!Object.hasOwn(views, type)) throw new Error('Tipo de dado desconhecido.');
      return new views[type](bytes.buffer);
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]));
  }
  return value;
}
