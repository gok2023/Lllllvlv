export type PlayerKind =
  | "iina"
  | "mpv"
  | "mpvnet"
  | "vlc"
  | "potplayer"
  | "mpc-hc"
  | "mpc-be"
  | "cine"
  | "custom";
export type Platform = "darwin" | "win32" | "linux";
export type AppPage = "home" | "library" | "settings" | "setup";
export type SettingsPage =
  | "players"
  | "general"
  | "servers"
  | "statistics"
  | "diagnostics"
  | "about";
export type AppDirectory = "program" | "data";
export type AppDirectories = Record<AppDirectory, string>;
export interface Server {
  id: string;
  name: string;
  url: string;
  providerId: string;
}
export interface ServerCredentials {
  username: string;
  password: string;
}
export interface ServerInput {
  id?: string;
  name: string;
  url: string;
  providerId: string;
  // Omission keeps saved credentials when the server address is unchanged.
  credentials?: ServerCredentials;
}
export interface ServerConnectionInput {
  id?: string;
  url: string;
  providerId: string;
  credentials?: ServerCredentials;
}
export interface ServerConnectionResult {
  serverName: string;
  authenticated: boolean;
  logoutFailed?: boolean;
}
export interface Player {
  id: string;
  name: string;
  kind: PlayerKind;
  executable: string;
  prefixArgs: string[];
  arguments?: string[];
  mpvIpc?: boolean;
  manual?: boolean;
}
export interface CustomPlayerInput {
  id?: string;
  name: string;
  executable: string;
  arguments: string[];
  mpvIpc?: boolean;
}
export interface Settings {
  servers: Server[];
  activeServerId?: string;
  players: Player[];
  defaultPlayerId?: string;
  autoNext: boolean;
  fullscreen: boolean;
  theme: "system" | "dark" | "light";
  visualTheme: import("./visual-themes").VisualThemeId;
  visualBackground: import("./visual-themes").VisualBackgroundId;
  language: import("./i18n").Language;
  setupCompleted: boolean;
  updateMode?: "auto" | "notify" | "manual";
  lastUpdateCheck?: number;
  notifiedVersion?: string;
  playerScanCompleted: boolean;
  runInBackground: boolean;
  remindOnClose: boolean;
  startupVideoEnabled: boolean;
  startupVideoSoundEnabled: boolean;
  startupVideoVolume: number;
  jellyfinPluginsExpanded: boolean;
  startupVideoName?: string;
  startupVideoFile?: string;
}
export interface PlaybackItem {
  id: string;
  title: string;
  seriesTitle?: string;
  providerData?: unknown;
  // A following file segment of the same item, independent of the auto-next preference.
  continuation?: boolean;
}
export interface PlaybackSource {
  id: string;
  name?: string;
  providerData?: unknown;
}
export interface PlayIntent {
  itemIds: string[];
  startIndex?: number;
  startTicks?: number;
  mediaSourceId?: string;
  audioIndex?: number;
  subtitleIndex?: number;
  shuffle?: boolean;
  expand?: boolean;
}
export interface PreparedMedia {
  item: PlaybackItem;
  source: PlaybackSource;
  playSessionId: string;
  url: string;
  startSeconds: number;
  runTimeTicks?: number;
  audioId?: number;
  subtitleId?: number | "no";
  audioStreamIndex?: number;
  subtitleStreamIndex?: number;
  subtitleUrl?: string;
  headers: Record<string, string>;
}
export type PlaybackRecord =
  | {
      status: "verified";
      position: number;
      reportedPosition: number;
      played: boolean;
      playCount?: number;
      lastPlayedAt?: string;
      minimumResumeSeconds?: number;
    }
  | { status: "unavailable" };
export interface PlaybackState {
  status: "idle" | "preparing" | "playing" | "paused" | "external" | "error";
  mpvFile?: string;
  title?: string;
  playerName?: string;
  position: number;
  duration: number;
  queue: { id: string; title: string; duration?: number; position?: number }[];
  index: number;
  error?: string;
  syncError?: string;
  sync?: {
    status: "pending" | "success" | "error";
    event: "start" | "progress" | "stop";
    time?: string;
    error?: string;
    record?: PlaybackRecord;
  };
}
export interface Diagnostics {
  version: string;
  platform: string;
  arch: string;
  osRelease: string;
  electron: string;
  chromium: string;
  node: string;
  locale: string;
  theme: string;
  credentialsAvailable: boolean;
  serverCount: number;
  webStatus: AppState["webStatus"];
  adapterStatus?: AppState["adapterStatus"];
  playback: Pick<
    PlaybackState,
    "status" | "position" | "duration" | "error" | "syncError" | "sync"
  >;
  players: { name: string; kind: PlayerKind; default: boolean }[];
  logs: { time: string; message: string }[];
}
export interface UpdateState {
  status:
    | "disabled"
    | "idle"
    | "checking"
    | "up-to-date"
    | "available"
    | "downloading"
    | "downloaded"
    | "installing"
    | "error";
  reason?: "development" | "unsigned-mac" | "unsupported-package";
  patch?: { revision: number; notes: string; bytes: number };
  version?: string;
  percent?: number;
}
export type DownloadableTheme = "elysium" | "nightreign" | "death-stranding";
export interface ThemeUpdateState<Art = import("./visual-themes").BackgroundPreset> {
  status: "idle" | "checking" | "available" | "current" | "downloading" | "error";
  installed?: { revision: number; notes: string; backgrounds: Record<string, Art> };
  available?: { revision: number; notes: string; bytes: number };
  percent?: number;
}
export interface AppState {
  revision: number;
  settings: Settings;
  playback: PlaybackState;
  platform: Platform;
  version: string;
  updates: UpdateState;
  cinema?: import("./mpv-cinema").CinemaState;
  elysium?: ThemeUpdateState;
  nightreign?: ThemeUpdateState<{ file: string; name: string }>;
  "death-stranding"?: ThemeUpdateState<{ file: string; name: string }>;
  hotfix?: {
    revision: number;
    recovered: boolean;
    history: { revision: number; notes: string; restore?: string }[];
  };
  webStatus: "closed" | "loading" | "ready" | "error";
  webError?: string;
  credentialsAvailable: boolean;
  serverFavicons: Record<string, string>;
  adapterStatus?: "waiting" | "sign-in" | "ready" | "error";
  locale: import("./i18n").Locale;
  providers: { id: string; name: string; supportsCredentials?: boolean }[];
  page: AppPage;
  settingsPage: SettingsPage;
  playbackPopupOpen: boolean;
  serverPopupOpen: boolean;
  playbackSource?: { serverId: string; itemId: string };
  watchStatisticsServerId?: string;
  browser: {
    url: string;
    serverId?: string;
    openServerIds: string[];
    canGoBack: boolean;
    canGoForward: boolean;
  };
  fullscreen: boolean;
}
export type PlaybackControl =
  | { action: "pause" | "next" | "previous" | "stop" }
  | { action: "seek"; seconds: number }
  | { action: "jump"; index: number };
export interface DesktopAPI {
  jellyfinPluginsGet(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinPluginState>;
  jellyfinPluginsChooseDirectory(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinPluginState>;
  jellyfinPluginsInstall(
    this: void,
    serverId: string,
    pluginId: string,
    useRecommendedConfiguration?: boolean,
  ): Promise<import("./jellyfin-plugins").JellyfinPluginState>;
  jellyfinPluginsRestart(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinPluginState>;
  jellyfinPluginsThoroughGet(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinThoroughUninstallState | null>;
  jellyfinPluginsThoroughPrepare(
    this: void,
    serverId: string,
    selections: import("./jellyfin-plugins").JellyfinThoroughUninstallSelection[],
  ): Promise<import("./jellyfin-plugins").JellyfinThoroughUninstallState>;
  jellyfinPluginsThoroughContinue(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinThoroughUninstallState | null>;
  jellyfinPluginsThoroughCancel(
    this: void,
    serverId: string,
  ): Promise<import("./jellyfin-plugins").JellyfinThoroughUninstallState | null>;
  getWatchStatistics(this: void): Promise<import("./watch-statistics").WatchStatisticsView | null>;
  watchItem(
    this: void,
    request: import("./watch-statistics").WatchItemRequest,
  ): Promise<import("./watch-statistics").WatchItemResult>;
  correctWatchLibrary(
    this: void,
    input: { recordId: string; libraryId: string | null; remember: boolean },
  ): Promise<import("./watch-statistics").WatchStatisticsView>;
  linkWatchMedia(
    this: void,
    input: { fromItemId: string; toItemId: string },
  ): Promise<import("./watch-statistics").WatchStatisticsView>;
  listWatchIdentityCases(this: void): Promise<import("./watch-statistics").WatchIdentityTicket[]>;
  searchWatchIdentityTargets(
    this: void,
    input: { fromItemId: string; query: string },
  ): Promise<import("./watch-statistics").WatchIdentityTarget[]>;
  previewWatchIdentityDecision(
    this: void,
    input: import("./watch-statistics").WatchIdentityDecisionInput,
  ): Promise<import("./watch-statistics").WatchIdentityDecisionPreview>;
  decideWatchIdentity(
    this: void,
    input: {
      decision: import("./watch-statistics").WatchIdentityDecisionInput;
      previewToken: string;
    },
  ): Promise<import("./watch-statistics").WatchStatisticsView>;
  reviewWatchStatistics(
    this: void,
    input: import("./watch-statistics").WatchReviewAction,
  ): Promise<import("./watch-statistics").WatchStatisticsView | null>;
  previewWatchStatisticsReview(
    this: void,
    input: import("./watch-statistics").WatchBatchReviewInput,
  ): Promise<import("./watch-statistics").WatchBatchReviewPreview>;
  refreshWatchStatistics(this: void): Promise<void>;
  getWatchStatisticsStatus(
    this: void,
  ): Promise<{ playing: boolean; syncing: boolean; error?: string }>;
  getWatchStatisticsPathStatus(
    this: void,
  ): Promise<{ local: boolean; path?: string; manual: boolean; needsManualPath: boolean }>;
  chooseWatchStatisticsPath(
    this: void,
  ): Promise<{ local: boolean; path?: string; manual: boolean; needsManualPath: boolean } | null>;
  autoDiscoverWatchStatisticsPath(
    this: void,
  ): Promise<{ local: boolean; path?: string; manual: boolean; needsManualPath: boolean }>;
  clearWatchStatisticsPath(
    this: void,
  ): Promise<{ local: boolean; path?: string; manual: boolean; needsManualPath: boolean }>;
  saveWatchStatisticsSettings(
    this: void,
    settings: import("./watch-statistics").WatchStatisticsSettings,
  ): Promise<import("./watch-statistics").WatchStatisticsView | null>;
  previewWatchStatisticsImport(
    this: void,
  ): Promise<import("./watch-statistics").WatchStatisticsImportPreview | null>;
  importWatchStatistics(
    this: void,
    mode: "replace" | "merge",
  ): Promise<import("./watch-statistics").WatchStatisticsView>;
  exportWatchStatistics(this: void): Promise<string | null>;
  onWatchStatisticsUpdated(
    this: void,
    callback: (snapshot: import("./watch-statistics").WatchStatisticsView | null) => void,
  ): () => void;
  onWatchStatisticsStatus(
    this: void,
    callback: (status: { playing: boolean; syncing: boolean; error?: string }) => void,
  ): () => void;
  getState(this: void): Promise<AppState>;
  saveServer(this: void, server: ServerInput): Promise<AppState>;
  getServerCredentials(this: void, id: string): Promise<ServerCredentials | null>;
  testServerConnection(this: void, server: ServerConnectionInput): Promise<ServerConnectionResult>;
  removeServer(this: void, id: string): Promise<AppState>;
  openServer(this: void, id: string): Promise<AppState>;
  closeServer(this: void, id: string): Promise<AppState>;
  showPage(this: void, page: AppPage, section?: SettingsPage): Promise<void>;
  togglePlaybackPopup(
    this: void,
    anchor: {
      x: number;
      y: number;
      width: number;
      height: number;
    },
  ): Promise<void>;
  hidePlaybackPopup(this: void): Promise<void>;
  toggleServerPopup(
    this: void,
    anchor: { x: number; y: number; width: number; height: number },
  ): Promise<void>;
  hideServerPopup(this: void): Promise<void>;
  addServer(this: void): Promise<void>;
  openPlaybackItem(this: void): Promise<void>;
  showError(this: void, visible: boolean): Promise<void>;
  discoverPlayers(this: void): Promise<AppState>;
  choosePlayer(this: void, kind: PlayerKind): Promise<AppState>;
  removePlayer(this: void, id: string): Promise<AppState>;
  manageCinema(this: void, action: import("./mpv-cinema").CinemaAction): Promise<void>;
  choosePlayerExecutable(this: void): Promise<string | null>;
  chooseStartupVideo(this: void): Promise<AppState | null>;
  setStartupVideo(this: void, path: string): Promise<AppState>;
  startupVideoPath(this: void, file: File): string;
  clearStartupVideo(this: void): Promise<AppState>;
  getStartupVideo(this: void): Promise<string | null>;
  finishStartupVideo(this: void): Promise<void>;
  restartApp(this: void): Promise<void>;
  chooseDataDirectory(this: void): Promise<string | null>;
  migrateDataDirectory(this: void, target: string): Promise<void>;
  saveCustomPlayer(this: void, player: CustomPlayerInput): Promise<AppState>;
  updateSettings(
    this: void,
    settings: Partial<
      Pick<
        Settings,
        | "defaultPlayerId"
        | "autoNext"
        | "fullscreen"
        | "theme"
        | "visualTheme"
        | "visualBackground"
        | "language"
        | "setupCompleted"
        | "updateMode"
        | "runInBackground"
        | "remindOnClose"
        | "startupVideoEnabled"
        | "startupVideoSoundEnabled"
        | "startupVideoVolume"
        | "jellyfinPluginsExpanded"
      >
    >,
  ): Promise<AppState>;
  control(this: void, control: PlaybackControl): Promise<void>;
  playbackStill?(file: string, index: number, seconds?: number): Promise<string | null>;
  mpvPlayback(
    this: void,
    file: string,
    change?: import("./mpv-playback").MpvAdjustment,
  ): Promise<import("./mpv-playback").MpvDetails | null>;
  surfaceReady(this: void, surface: "servers" | "playback"): Promise<void>;
  navigate(
    this: void,
    action: "back" | "forward" | "reload" | "forceReload" | "stop" | "home",
  ): Promise<void>;
  resetSession(this: void, id: string): Promise<AppState>;
  openGuide(this: void, kind: PlayerKind): Promise<void>;
  exportDiagnostics(this: void): Promise<string | null>;
  getDiagnostics(this: void): Promise<
    Diagnostics & {
      directories: AppDirectories;
      dataMigration?: { available: boolean; error?: string };
    }
  >;
  openDirectory(this: void, target: AppDirectory): Promise<void>;
  copyDiagnostics(this: void): Promise<void>;
  openLink(this: void, target: "product" | "github" | "issue"): Promise<void>;
  checkForUpdates(this: void, action?: "download"): Promise<void>;
  updateTheme(this: void, theme: DownloadableTheme, action: "check" | "download"): Promise<void>;
  installUpdate(this: void): Promise<void>;
  rollbackHotfix(this: void): Promise<void>;
  openReleases(this: void): Promise<void>;
  onState(this: void, callback: (state: AppState) => void): () => void;
  onAddServer(this: void, callback: () => void): () => void;
}
