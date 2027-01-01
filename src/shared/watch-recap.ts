// Recap can change dates locally. Other filters already apply to every scene.
// No tokens, raw records, paths, devices or user IDs cross this boundary.
export interface WatchScene {
  key: string;
  work: string;
  title: string;
  at: number;
  linked: boolean;
  // "Episode" is only used when a playback has no known parent series.
  type: "Movie" | "Series" | "Episode";
  seasonNumber?: number;
  episodeNumber?: number;
  // Ordinals local to this projection. They carry neither source IDs nor archive identity.
  activity: number;
  episode?: number;
  seconds: number;
}

export interface WatchRecapData {
  scope?: string;
  // Initial interval from the statistics page, in local calendar time [from, until).
  period: string;
  from?: number;
  until: number;
  filter?: string;
  year?: number;
  daySelected: boolean;
  scenes: WatchScene[];
}
