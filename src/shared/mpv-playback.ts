export const cinemaModes = ["auto", "film", "anime"] as const;
type CinemaMode = (typeof cinemaModes)[number];

export type MpvAdjustment =
  | { option: "speed" | "audio-delay" | "sub-delay"; value: number }
  | { option: "cinema-panel"; value: "picture" | "info" | "history" | "queue" }
  | { option: "cinema-mode"; value: CinemaMode }
  | { option: "sub-visibility"; value: boolean };

export interface MpvDetails {
  cinema?: { selected: CinemaMode; detected: "film" | "anime" };
  processing?: {
    w: number;
    h: number;
    state: string;
    summary: string;
    detail: string;
    scale: string;
    motion: string;
    ai: string;
    tier: number;
    ms: number;
    limited: boolean;
    fps?: number;
  };
  width?: number;
  height?: number;
  fps?: number;
  video?: string;
  source?: string;
  target?: string;
  decoder?: string;
  audio?: string;
  channels?: number;
  outputChannels?: number;
  audioLanguage?: string;
  subtitles?: string;
  subtitleLanguage?: string;
  visible?: boolean;
  speed?: number;
  audioDelay?: number;
  subDelay?: number;
  cache?: number;
  dropped?: number;
  buffering: boolean;
}
