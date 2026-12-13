// Downloads the picture Anygoshi turns into. Claude gives a URL, a search, or both.
// The URL may be a direct image, a Wikipedia article or any other web page: for a
// page, the picture is the one the page declares as its preview (og:image). The
// search goes to Openverse, which indexes openly licensed pictures from Flickr,
// Wikimedia, museums and other collections; it is tried when there is no URL or
// the URL gives nothing. Every address is treated as untrusted: HTTPS to public hostnames only, image types only,
// with size caps and a timeout. Nothing touches the disk; bytes go straight to
// the renderer, which cuts the subject out like any pasted photo.
import { isIP } from 'node:net';

const maxBytes = 10 * 1024 * 1024;
const timeoutMs = 10_000;
const maxPageBytes = 2 * 1024 * 1024;
const imageTypes = /^image\/(jpeg|png|webp|gif)\b/;
const pageTypes = /^(text\/html|application\/xhtml\+xml)\b/;
// Wikimedia asks automated clients to identify themselves; other sites mostly
// serve their pages only to clients that look like a browser.
const headers = {
  'User-Agent': 'Mozilla/5.0 (compatible; Anygoshi/0.1; desktop companion app)',
  Accept: 'image/webp,image/png,image/jpeg,text/html;q=0.9,*/*;q=0.5',
};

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

/** The body of a response, or undefined past `limit` bytes. */
async function read(response: Response, limit: number): Promise<Buffer | undefined> {
  if (Number(response.headers.get('content-length') ?? 0) > limit) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body!) {
    size += chunk.byteLength;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

/** The preview picture a page declares (og:image, twitter:image or image_src), as an absolute URL. */
function pagePicture(html: string, page: URL): string | undefined {
  const head = html.slice(0, 600_000);
  for (const tag of head.match(/<(meta|link)\b[^>]*>/gi) ?? []) {
    const attribute = (name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find(Boolean);
    const key = (attribute('property') ?? attribute('name') ?? attribute('rel') ?? '').toLowerCase();
    if (!['og:image', 'og:image:secure_url', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image_src'].includes(key)) continue;
    const value = attribute('content') ?? attribute('href');
    if (!value) continue;
    try {
      return new URL(value.replace(/&(amp|quot|apos|lt|gt);/g, (_, name: string) => entities[name]), page).href;
    } catch {
      // A broken address: try the next tag.
    }
  }
  return undefined;
}

/** An image's bytes, or, for a web page, the bytes of the picture it declares. */
async function download(url: URL, signal: AbortSignal, followPage = true): Promise<Buffer | undefined> {
  const response = await fetch(url, { headers, signal });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !publicHttpsUrl(response.url)) return undefined;
  if (imageTypes.test(type)) return read(response, maxBytes);
  if (!followPage || !pageTypes.test(type)) return undefined;
  const html = await read(response, maxPageBytes);
  const picture = html && publicHttpsUrl(pagePicture(html.toString('utf8'), new URL(response.url)));
  return picture && download(picture, signal, false);
}

/** Pictures Openverse finds for the search, best first, as small thumbnails when it has them. */
async function searchPictures(query: string, signal: AbortSignal): Promise<string[]> {
  const search = new URL('https://api.openverse.org/v1/images/');
  search.search = new URLSearchParams({ q: query, page_size: '5' }).toString();
  const response = await fetch(search, { headers: { ...headers, Accept: 'application/json' }, signal });
  if (!response.ok) return [];
  const { results } = await response.json() as { results?: { url?: string; thumbnail?: string }[] };
  return (results ?? []).map(result => result.thumbnail ?? result.url).filter((url): url is string => !!url);
}

/** A picture and where it came from, in a few words. */
export interface Picture {
  bytes: Buffer;
  source: string;
}

async function fromUrl(url: URL, signal: AbortSignal): Promise<Picture | undefined> {
  const lead = await wikipediaImage(url, signal);
  const image = lead ? publicHttpsUrl(lead) : url;
  const bytes = image && await download(image, signal);
  return bytes ? { bytes, source: lead ? 'wikipedia' : `link ${url.hostname}` } : undefined;
}

async function fromSearch(query: string, signal: AbortSignal): Promise<Picture | undefined> {
  for (const address of await searchPictures(query, signal)) {
    const url = publicHttpsUrl(address);
    const bytes = url && await download(url, signal, false).catch(() => undefined);
    if (bytes) return { bytes, source: `busca "${query}"` };
  }
  return undefined;
}

/**
 * Fetches the picture for a URL (direct image, Wikipedia article or any web page)
 * and, failing that, for a search. Undefined when nothing usable comes back.
 */
export async function fetchImage(value: unknown, query: unknown, signal: AbortSignal): Promise<Picture | undefined> {
  const url = publicHttpsUrl(value);
  const search = typeof query === 'string' ? query.trim().slice(0, 100) : '';
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  try {
    const picture = url && await fromUrl(url, timeout).catch(error => {
      console.warn('Falha ao baixar a imagem do endereço.', url.href, error);
      return undefined;
    });
    return picture || (search ? await fromSearch(search, timeout) : undefined);
  } catch (error) {
    console.warn('Falha ao buscar a imagem.', search, error);
    return undefined;
  }
}
