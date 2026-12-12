import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';
import { createSegmenter } from './segmenter';
import { inputSize, segmentChannel } from './segmentation';

const segment = createSegmenter(join(app.getAppPath(), 'assets', 'models', 'u2netp.onnx'));

function openLauncher(): void {
  const window = new BrowserWindow({
    width: 320,
    height: 320,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: { preload: join(__dirname, 'preload.js') },
  });

  window.webContents.ipc.once('scene-ready', () => window.show());
  window.webContents.ipc.handle(segmentChannel, (_, pixels: unknown) => {
    if (!(pixels instanceof Uint8ClampedArray) || pixels.length !== inputSize * inputSize * 4) {
      throw new Error('Dados de imagem inválidos.');
    }
    return segment(pixels);
  });
  void window.loadFile(join(app.getAppPath(), 'src', 'renderer', 'index.html'))
    .catch((error: unknown) => {
      console.error('Falha ao carregar o launcher.', error);
      app.exit(1);
    });
}

void app.whenReady().then(() => {
  openLauncher();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openLauncher();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
