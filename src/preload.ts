import { contextBridge, ipcRenderer } from 'electron';
import { segmentChannel } from './segmentation';

window.addEventListener('scene-ready', () => ipcRenderer.send('scene-ready'), { once: true });
contextBridge.exposeInMainWorld('segmentForeground', (pixels: Uint8ClampedArray) =>
  ipcRenderer.invoke(segmentChannel, pixels));
