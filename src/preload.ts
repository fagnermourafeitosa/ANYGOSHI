import { contextBridge, ipcRenderer } from 'electron';
import { AnygoshiBridge, channels } from './ipc';

const bridge: AnygoshiBridge = {
  sceneReady: () => ipcRenderer.send(channels.sceneReady),
  segmentForeground: pixels => ipcRenderer.invoke(channels.segment, pixels),
  loadPortraitFrame: id => ipcRenderer.invoke(channels.portraitFrame, id),
  requestMicrophone: () => ipcRenderer.invoke(channels.microphone),
  requestCamera: () => ipcRenderer.invoke(channels.camera),
  converse: (wav, dev, before) => ipcRenderer.invoke(channels.turn, wav, dev, before),
  onDevJob: listener => {
    ipcRenderer.on(channels.devJob, (_, note: string) => listener(note));
  },
  announce: note => ipcRenderer.invoke(channels.announce, note),
  onDevProgress: listener => {
    ipcRenderer.on(channels.devProgress, (_, tool: string, detail: string) => listener(tool, detail));
  },
  fetchImage: (url, search) => ipcRenderer.invoke(channels.image, url, search),
  resetConversation: () => ipcRenderer.invoke(channels.reset),
  debugMode: () => ipcRenderer.invoke(channels.debug),
  synthesize: reply => ipcRenderer.invoke(channels.synthesize, reply.speech),
};

contextBridge.exposeInMainWorld('anygoshi', bridge);
