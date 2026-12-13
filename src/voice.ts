// Shared by the renderer and the main process.
export const sampleRate = 16_000;
export const maxRecordingSeconds = 35;

export const paces = ['lento', 'natural', 'animado'] as const;
export type Pace = typeof paces[number];

/** Portrait expressions a reply can ask for. Each must exist in portrait-frames.ts. */
export const moods = ['neutro', 'alegria', 'curiosidade', 'surpresa', 'desconfianca', 'concentracao'] as const;
export type Mood = typeof moods[number];

/** What the particles show while Anygoshi speaks. */
export const shows = ['rosto', 'emoji', 'imagem'] as const;
export type Show = typeof shows[number];

export interface VoiceReply {
  /** What Anygoshi says, one or two short sentences. */
  fala: string;
  /** Face held while speaking and afterwards. */
  expressao: Mood;
  /** Speaking rate. */
  ritmo: Pace;
  /** The face, an emoji, or a real picture, during the speech. */
  mostrar: Show;
  /** The emoji to show, or the fallback when the image fails. May be empty. */
  emoji: string;
  /** A direct image URL or a Wikipedia article URL, when showing an image. */
  imagem_url: string;
}

export interface VoiceTurn {
  transcript: string;
  reply?: VoiceReply;
  notice?: string;
}
