// Downloads the picture Anygoshi turns into. The URL comes from Claude, so it is
// treated as untrusted: HTTPS to public hostnames only, image types only, with a
// size cap and a timeout. Nothing touches the disk; bytes go straight to the
// renderer, which cuts the subject out like any pasted photo.
import { isIP } from 'node:net';

const maxBytes = 10 * 1024 * 1024;
const timeoutMs = 8_000;
const imageTypes = /^image\/(jpeg|png|webp|gif)\b/;
// Wikimedia asks automated clients to identify themselves.
const headers = { 'User-Agent': 'Anygoshi/0.1 (desktop companion app)' };

function publicHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string') return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const local = host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || !host.includes('.');
  if (url.protocol !== 'https:' || isIP(host) || local || url.username || url.password) return undefined;
  return url;
}

/** For a Wikipedia article URL, the address of its lead image. */
async function wikipediaImage(url: URL, signal: AbortSignal): Promise<string | undefined> {
  const title = url.pathname.match(/^\/wiki\/(.+)$/)?.[1];
  if (!title || !/(^|\.)wikipedia\.org$/.test(url.hostname)) return undefined;
  const summary = await fetch(`https://${url.hostname}/api/rest_v1/page/summary/${title}`, { headers, signal });
  if (!summary.ok) return undefined;
  const page = await summary.json() as { thumbnail?: { source?: string }; originalimage?: { source?: string } };
  // The thumbnail (~320px) already matches the segmentation input size.
  return page.thumbnail?.source ?? page.originalimage?.source;
}

async function download(url: URL, signal: AbortSignal): Promise<Buffer | undefined> {
  const response = await fetch(url, { headers, signal });
  if (!response.ok || !publicHttpsUrl(response.url) || !imageTypes.test(response.headers.get('content-type') ?? '')) {
    return undefined;
  }
  if (Number(response.headers.get('content-length') ?? 0) > maxBytes) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body!) {
    size += chunk.byteLength;
    if (size > maxBytes) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Fetches an image from a direct image URL or a Wikipedia article URL.
 * Undefined when the URL is not allowed or nothing usable comes back.
 */
export async function fetchImage(value: unknown, signal: AbortSignal): Promise<Buffer | undefined> {
  const url = publicHttpsUrl(value);
  if (!url) return undefined;
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  try {
    const lead = await wikipediaImage(url, timeout);
    const image = lead ? publicHttpsUrl(lead) : url;
    return image && await download(image, timeout);
  } catch (error) {
    console.warn('Falha ao baixar a imagem.', url.href, error);
    return undefined;
  }
}
