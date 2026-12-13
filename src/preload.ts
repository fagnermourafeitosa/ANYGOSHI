import { contextBridge, ipcRenderer } from 'electron';
import { AnygoshiBridge, channels } from './ipc';

const bridge: AnygoshiBridge = {
  sceneReady: () => ipcRenderer.send(channels.sceneReady),
  segmentForeground: pixels => ipcRenderer.invoke(channels.segment, pixels),
  loadPortraitFrame: id => ipcRenderer.invoke(channels.portraitFrame, id),
  requestMicrophone: () => ipcRenderer.invoke(channels.microphone),
  transcribe: (wav, elapsed) => ipcRenderer.invoke(channels.transcribe, wav, elapsed),
  speak: reply => ipcRenderer.invoke(channels.speak, reply.fala, reply.ritmo),
};

contextBridge.exposeInMainWorld('anygoshi', bridge);
