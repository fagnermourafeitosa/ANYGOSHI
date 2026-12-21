import { contextBridge, ipcRenderer } from 'electron';
import { AnygoshiBridge, channels } from './ipc';
import type { EarlyReply, Sky } from './voice';

const bridge: AnygoshiBridge = {
  habits: () => ipcRenderer.invoke(channels.habits),
  play: game => ipcRenderer.invoke(channels.play, game),
  preferences: () => ipcRenderer.invoke(channels.preferences),
  saveSettings: settings => ipcRenderer.invoke(channels.saveSettings, settings),
  editFact: (id, text) => ipcRenderer.invoke(channels.editFact, id, text),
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
  remembered: () => ipcRenderer.invoke(channels.remembered),
  onAddonSay: listener => { ipcRenderer.on(channels.addonSay, (_, text: string, sky?: Sky) => listener(text, sky)); },
  onLocate: listener => { ipcRenderer.on(channels.locate, () => listener()); },
  located: answer => ipcRenderer.invoke(channels.located, answer),
  addonView: () => ipcRenderer.invoke(channels.addonView),
  addonInput: (name, input) => ipcRenderer.invoke(channels.addonInput, name, input),
  onAddonView: listener => { ipcRenderer.on(channels.addonView, (_, view) => listener(view)); },
  greet: arrival => ipcRenderer.invoke(channels.greet, arrival),
  knownOwner: () => ipcRenderer.invoke(channels.knownOwner),
  findFaces: (pixels, width) => ipcRenderer.invoke(channels.findFaces, pixels, width),
  identifyFace: crop => ipcRenderer.invoke(channels.identifyFace, crop),
  rememberFace: crops => ipcRenderer.invoke(channels.rememberFace, crops),
  forgetOwner: () => ipcRenderer.invoke(channels.forgetOwner),
  sight: sight => ipcRenderer.invoke(channels.sight, sight),
  look: (photo, words) => ipcRenderer.invoke(channels.look, photo, words),
  ownerHere: () => ipcRenderer.invoke(channels.ownerHere),
  wantsNow: () => ipcRenderer.invoke(channels.wantsNow),
  pursue: () => ipcRenderer.invoke(channels.pursue),
  onLonging: listener => { ipcRenderer.on(channels.longing, (_, level: number) => listener(level)); },
  debugMode: () => ipcRenderer.invoke(channels.debug),
  onAsking: listener => { ipcRenderer.on(channels.asking, () => listener()); },
  onSearching: listener => { ipcRenderer.on(channels.searching, () => listener()); },
  onEarly: listener => {
    ipcRenderer.on(channels.early, (_, early: EarlyReply) => listener(early));
  },
  synthesize: text => ipcRenderer.invoke(channels.synthesize, text),
};

contextBridge.exposeInMainWorld('anygoshi', bridge);
