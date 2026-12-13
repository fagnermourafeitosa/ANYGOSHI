// Builds everything into dist/:
//   main.js, preload.js, segment-worker.js   main process (Node, CommonJS)
//   renderer/                                 page, bundle, styles, font, audio worklet
//   anygoshi-voice                            native speech helper (macOS only)
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';

await rm('dist', { recursive: true, force: true });

await build({
  entryPoints: ['src/main.ts', 'src/preload.ts', 'src/segment-worker.ts'],
  outdir: 'dist',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'cjs',
});

await build({
  entryPoints: ['src/renderer/index.ts'],
  outdir: 'dist/renderer',
  bundle: true,
  loader: { '.woff2': 'file' },
});

await mkdir('dist/renderer', { recursive: true });
await copyFile('src/renderer/index.html', 'dist/renderer/index.html');
await copyFile('src/renderer/mic-worklet.js', 'dist/renderer/mic-worklet.js');

// SpeechAnalyzer and Foundation Models need the macOS 26 SDK.
if (process.platform === 'darwin') {
  const architecture = process.arch === 'arm64' ? 'arm64' : 'x86_64';
  const swift = spawnSync('swiftc', [
    '-target', `${architecture}-apple-macosx26.0`,
    '-O', 'src/native/voice.swift', '-o', 'dist/anygoshi-voice',
  ], { stdio: 'inherit' });
  if (swift.error) throw swift.error;
  if (swift.status !== 0) process.exit(swift.status ?? 1);
}
