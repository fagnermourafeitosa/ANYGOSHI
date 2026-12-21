// Serves the screen to a browser, so a tablet can be Anygoshi's body while the Mac
// stays its mind. The page is the same renderer; `remote-bridge.js` stands in for
// the preload script and reaches the same handlers over HTTP: POST /invoke for
// calls, GET /events (server-sent events) for what the main process sends.
//
// It listens on 127.0.0.1 only. A tablet on USB reaches it with
// `adb reverse tcp:<port> tcp:<port>`, and to the tablet's browser it is then
// http://localhost, a secure context where the microphone and camera work.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { decode, encode, remoteVisible } from './wire';

type Handler = (...args: any[]) => unknown;

export interface Remote {
  handle(channel: string, handler: Handler): void;
  send(channel: string, ...args: unknown[]): void;
  /** Whether a remote page is on screen, the condition for its camera. */
  visible(): boolean;
  close(): void;
}

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};
const maxBody = 32 * 1024 * 1024;

// Installed from Chrome's menu, the page opens as its own full-screen app.
const manifest = JSON.stringify({
  name: 'Anygoshi',
  short_name: 'Anygoshi',
  start_url: '/',
  scope: '/',
  display: 'fullscreen',
  background_color: '#000000',
  theme_color: '#000000',
  icons: [192, 512].map(size => ({ src: `icons/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any maskable' })),
});

// On a tablet the screen is the device: no case around it, only black. The layout
// keeps its desktop size (320 px wide); remote-bridge.js sets the viewport so the
// browser scales it to fill the screen.
const remoteStyle = `html, body { background: #000; }
body { width: 320px; margin: 0 auto; padding: 0; }
.launcher { width: 320px; height: 320px; padding: 0; border: 0; border-radius: 0; background: #000; box-shadow: none; }
.oled { border: 0; border-radius: 0; background: #000; box-shadow: none; }
`;

export function serveRemote(root: string, port: number): Remote {
  const handlers = new Map<string, Handler>();
  const streams = new Map<string, ServerResponse>();
  const shown = new Set<string>();
  // Which build this is: a page left open from another one reloads itself.
  const build = createHash('sha256');
  for (const name of ['index.html', 'index.js', 'index.css', 'remote-bridge.js']) build.update(readFileSync(join(root, name)));
  const version = build.digest('hex').slice(0, 16);
  const allowedHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);

  handlers.set(remoteVisible, (id: unknown, value: unknown) => {
    if (typeof id !== 'string' || !streams.has(id)) return;
    if (value === true) shown.add(id);
    else shown.delete(id);
  });

  const keepAlive = setInterval(() => { for (const stream of streams.values()) stream.write(': ping\n\n'); }, 25_000);

  const server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      console.error('Falha no acesso remoto.', error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
  server.listen(port, '127.0.0.1', () => console.log(`Anygoshi no navegador: http://localhost:${port}`));
  server.on('error', error => console.error('Acesso remoto indisponível.', error));

  async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // A page from another site, even one renamed to resolve here, never gets in.
    if (!allowedHosts.has(request.headers.host ?? '')) {
      response.writeHead(403).end();
      return;
    }
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method === 'POST' && url.pathname === '/invoke') return invoke(request, response);
    if (request.method !== 'GET') {
      response.writeHead(405).end();
      return;
    }
    if (url.pathname === '/events') return events(url.searchParams.get('id') ?? '', request, response);
    if (url.pathname === '/remote.css') return reply(response, types['.css'], remoteStyle);
    if (url.pathname === '/manifest.webmanifest') return reply(response, 'application/manifest+json', manifest);
    if (url.pathname === '/' || url.pathname === '/index.html') return reply(response, types['.html'], await page());
    return file(url.pathname, response);
  }

  function reply(response: ServerResponse, type: string, body: string | Buffer): void {
    response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    response.end(body);
  }

  async function page(): Promise<string> {
    const html = await readFile(join(root, 'index.html'), 'utf8');
    return html
      .replace("default-src 'none';", "default-src 'none'; connect-src 'self'; manifest-src 'self';")
      .replace('<link rel="stylesheet" href="index.css">',
        '<meta name="viewport" content="width=320">\n    <meta name="theme-color" content="#000000">\n    <link rel="manifest" href="manifest.webmanifest">\n    <link rel="stylesheet" href="index.css">\n    <link rel="stylesheet" href="remote.css">')
      .replace('<script defer src="index.js"></script>',
        '<script src="remote-bridge.js"></script>\n    <script defer src="index.js"></script>');
  }

  async function file(pathname: string, response: ServerResponse): Promise<void> {
    const path = normalize(join(root, decodeURIComponent(pathname)));
    if (!path.startsWith(root + sep) || !Object.hasOwn(types, extname(path))) {
      response.writeHead(404).end();
      return;
    }
    try {
      reply(response, types[extname(path)], await readFile(path));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      response.writeHead(404).end();
    }
  }

  function events(id: string, request: IncomingMessage, response: ServerResponse): void {
    if (!id) {
      response.writeHead(400).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    response.write(`event: version\ndata: ${version}\n\n`);
    streams.set(id, response);
    request.on('close', () => {
      if (streams.get(id) === response) streams.delete(id);
      shown.delete(id);
    });
  }

  async function invoke(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // The custom header forces a CORS preflight, which is never granted: other pages cannot call in.
    if (request.headers['x-anygoshi'] !== '1') {
      response.writeHead(403).end();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > maxBody) {
        response.writeHead(413).end();
        request.destroy();
        return;
      }
      chunks.push(chunk);
    }
    const { channel, args } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { channel?: unknown; args?: unknown };
    const handler = typeof channel === 'string' ? handlers.get(channel) : undefined;
    if (!handler || !Array.isArray(args)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const value = await handler(...decode(args) as unknown[]);
      reply(response, 'application/json', JSON.stringify({ value: encode(value) }));
    } catch (error) {
      console.error(`Falha em ${channel} (remoto).`, error);
      response.writeHead(500, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
    }
  }

  return {
    handle(channel, handler) { handlers.set(channel, handler); },
    send(channel, ...args) {
      const data = `data: ${JSON.stringify(encode([channel, ...args]))}\n\n`;
      for (const stream of streams.values()) stream.write(data);
    },
    visible: () => shown.size > 0,
    close() {
      clearInterval(keepAlive);
      for (const stream of streams.values()) stream.end();
      server.close();
    },
  };
}
