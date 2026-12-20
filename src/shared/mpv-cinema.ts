export const cinemaPlayerId = "managed:mpv-cinema";
export const cinemaActions = [
  "check",
  "install",
  "cancel",
  "rollback",
  "uninstall",
  "install-ai",
  "remove-ai",
  "folder",
] as const;
export type CinemaAction = (typeof cinemaActions)[number];

export type CinemaIssue =
  | "network"
  | "integrity"
  | "storage"
  | "busy"
  | "unsupported"
  | "ai"
  | "access"
  | "changed";
export interface CinemaState {
  status:
    | "idle"
    | "checking"
    | "available"
    | "current"
    | "downloading"
    | "installing"
    | "compiling"
    | "removing"
    | "error";
  installed?: { revision: number; notes: string; ai: boolean; aiBytes: number; damaged: boolean };
  available?: { revision: number; notes: string; bytes: number; rebuildAI: boolean };
  previous?: number;
  outcome?: "cancelled" | "rolled-back" | "uninstalled" | "installed" | "ai-ready" | "ai-removed";
  issue?: CinemaIssue;
  received?: number;
  total?: number;
  model?: number;
  saved?: boolean;
  cancellable?: boolean;
}
