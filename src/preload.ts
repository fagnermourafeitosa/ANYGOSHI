import { contextBridge, ipcRenderer } from 'electron';
import { AnygoshiBridge, channels } from './ipc';

const bridge: AnygoshiBridge = {
  sceneReady: () => ipcRenderer.send(channels.sceneReady),
  segmentForeground: pixels => ipcRenderer.invoke(channels.segment, pixels),
  loadPortraitFrame: id => ipcRenderer.invoke(channels.portraitFrame, id),
  requestMicrophone: () => ipcRenderer.invoke(channels.microphone),
  requestCamera: () => ipcRenderer.invoke(channels.camera),
  converse: wav => ipcRenderer.invoke(channels.turn, wav),
  fetchImage: url => ipcRenderer.invoke(channels.image, url),
  resetConversation: () => ipcRenderer.invoke(channels.reset),
  synthesize: reply => ipcRenderer.invoke(channels.synthesize, reply.speech),
};

contextBridge.exposeInMainWorld('anygoshi', bridge);
