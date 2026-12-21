// Builds everything into dist/:
//   main.js, preload.js, segment-worker.js   main process (Node, CommonJS)
//   renderer/                                 page, bundle, animation worker, styles, font, audio worklet
//   anygoshi-voice                            native speech helper (macOS only)
//   anygoshi-where.app                        native location helper (macOS only)
// and downloads the Pocket TTS voice binary into vendor/pocket-tts/ when missing.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'esbuild';

// Kyutai Pocket TTS, official macOS arm64 binary (voice "rafael"). The model
// weights are fetched by the binary itself on first run, into the Hugging Face cache.
const pocketTts = {
  directory: 'vendor/pocket-tts',
  binary: 'vendor/pocket-tts/pocket-tts-3.3.0-aarch64-apple-darwin/pocket-tts',
  url: 'https://github.com/kyutai-labs/pocket-tts/releases/download/v4.0.1/pocket-tts-3.3.0-aarch64-apple-darwin.tar.gz',
  sha256: 'ee9ca6c7c000ee72c5846e3a8ba01d08f56636d94a614d2259c3f12b8fd69afa',
};

// From the OpenCV Zoo: SFace (Apache 2.0) tells the owner's face from others, and
// YuNet (MIT) finds faces for a tablet, whose browser cannot.
const zoo = 'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models';
const models = [
  {
    file: 'vendor/sface/sface.onnx',
    url: `${zoo}/face_recognition_sface/face_recognition_sface_2021dec.onnx`,
    sha256: '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79',
  },
  {
    file: 'vendor/yunet/yunet.onnx',
    url: `${zoo}/face_detection_yunet/face_detection_yunet_2023mar.onnx`,
    sha256: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4',
  },
];

for (const { file, url, sha256 } of models) {
  if (existsSync(file)) continue;
  console.log(`Baixando ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Falha ao baixar ${url}: ${response.status}`);
  const model = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(model).digest('hex') !== sha256) throw new Error(`Checksum inesperado para ${file}.`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, model);
}

if (process.platform === 'darwin' && process.arch === 'arm64' && !existsSync(pocketTts.binary)) {
  console.log(`Baixando ${pocketTts.url}`);
  await mkdir(pocketTts.directory, { recursive: true });
  const response = await fetch(pocketTts.url);
  if (!response.ok) throw new Error(`Falha ao baixar ${pocketTts.url}: ${response.status}`);
  const archive = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(archive).digest('hex') !== pocketTts.sha256) {
    throw new Error('Checksum inesperado para o Pocket TTS.');
  }
  const file = `${pocketTts.directory}/pocket-tts.tar.gz`;
  await writeFile(file, archive);
  const unpacked = spawnSync('tar', ['xzf', 'pocket-tts.tar.gz'], { cwd: pocketTts.directory, stdio: 'inherit' });
  await rm(file);
  if (unpacked.status !== 0) throw new Error('Falha ao extrair o Pocket TTS.');
}

await rm('dist', { recursive: true, force: true });

await build({
  entryPoints: ['src/main.ts', 'src/preload.ts', 'src/segment-worker.ts'],
  outdir: 'dist',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'cjs',
  loader: { '.md': 'text', '.applescript': 'text' },
});

await build({
  entryPoints: ['src/renderer/index.ts', 'src/renderer/animation-worker.ts'],
  outdir: 'dist/renderer',
  bundle: true,
  loader: { '.woff2': 'file', '.md': 'text' },
});

// The bridge a browser page uses in place of the preload script (src/remote.ts).
await build({
  entryPoints: ['src/remote-bridge.ts'],
  outfile: 'dist/renderer/remote-bridge.js',
  bundle: true,
});

await mkdir('dist/renderer', { recursive: true });
await copyFile('src/renderer/index.html', 'dist/renderer/index.html');
await copyFile('src/renderer/mic-worklet.js', 'dist/renderer/mic-worklet.js');
// Icons for the full-screen app a browser can install (src/remote.ts).
await mkdir('dist/renderer/icons', { recursive: true });
for (const size of [192, 512]) await copyFile(`assets/icons/icon-${size}.png`, `dist/renderer/icons/icon-${size}.png`);

// SpeechAnalyzer and Foundation Models need the macOS 26 SDK.
if (process.platform === 'darwin') {
  const architecture = process.arch === 'arm64' ? 'arm64' : 'x86_64';
  const swift = spawnSync('swiftc', [
    '-target', `${architecture}-apple-macosx26.0`,
    '-O', 'src/native/voice.swift', '-o', 'dist/anygoshi-voice',
  ], { stdio: 'inherit' });
  if (swift.error) throw swift.error;
  if (swift.status !== 0) process.exit(swift.status ?? 1);

  // The location helper is a small app: macOS asks the owner in its name.
  const where = 'dist/anygoshi-where.app/Contents';
  await mkdir(`${where}/MacOS`, { recursive: true });
  await copyFile('src/native/where.plist', `${where}/Info.plist`);
  const built = spawnSync('swiftc', [
    '-target', `${architecture}-apple-macosx14.0`,
    '-O', 'src/native/where.swift', '-o', `${where}/MacOS/anygoshi-where`,
  ], { stdio: 'inherit' });
  if (built.status !== 0) process.exit(built.status ?? 1);
  const signed = spawnSync('codesign', ['--force', '--sign', '-', 'dist/anygoshi-where.app'], { stdio: 'inherit' });
  if (signed.status !== 0) process.exit(signed.status ?? 1);
}
