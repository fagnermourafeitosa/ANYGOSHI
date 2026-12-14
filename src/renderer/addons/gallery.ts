// The screen's side of the gallery addon: cut-outs go to it as PNGs, and come
// back from it ready to form, with no cutting out again.
import type { SavedForm } from '../../voice';
import type { Foreground } from '../particles/foreground';

/** Hands a cut-out to the gallery: one pasted in (it asks who it is), or the owner's own. */
export async function keepInGallery(form: Foreground, owner = false): Promise<void> {
  const blob = await new Promise<Blob | null>(resolve => form.mask.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const png = new Uint8Array(await blob.arrayBuffer());
  await window.anygoshi.addonInput('gallery', { png, bounds: form.bounds, aspectRatio: form.aspectRatio, owner });
}

/** A kept cut-out, ready to form. */
export async function savedForeground(saved: SavedForm): Promise<Foreground> {
  const bitmap = await createImageBitmap(new Blob([saved.png as Uint8Array<ArrayBuffer>], { type: 'image/png' }));
  try {
    const mask = document.createElement('canvas');
    mask.width = bitmap.width;
    mask.height = bitmap.height;
    mask.getContext('2d')!.drawImage(bitmap, 0, 0);
    return { mask, bounds: saved.bounds, aspectRatio: saved.aspectRatio };
  } finally {
    bitmap.close();
  }
}
