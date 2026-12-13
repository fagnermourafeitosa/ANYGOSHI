// Shared by the renderer and the main process. Field names match the JSON
// printed by the native helper (src/native/voice.swift).
export const sampleRate = 16_000;
export const maxRecordingSeconds = 35;

export const paces = ['lento', 'natural', 'animado'] as const;
export type Pace = typeof paces[number];

export interface VoiceReply {
  fala: string;
  forma: 'atual' | 'retrato' | 'lua';
  humor: 'calmo' | 'alegre' | 'curioso' | 'acolhedor';
  ritmo: Pace;
}

export interface VoiceTurn {
  transcript: string;
  reply?: VoiceReply;
  notice?: string;
}
