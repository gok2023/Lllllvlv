import { EventEmitter } from "node:events";
import { execFile } from "node:child_process";
import type { AppUpdater } from "electron-updater";
import type { Platform, UpdateState } from "../../src/shared/types";

type Patch = NonNullable<UpdateState["patch"]>;
interface HotfixChannel {
  check(): Promise<(Patch & { version: string }) | undefined>;
  download(revision: number, progress: (percent: number) => void): Promise<Patch>;
  restart(): void;
}

export type UpdateBackend = Pick<
  AppUpdater,
  | "on"
  | "autoDownload"
  | "autoInstallOnAppQuit"
  | "allowPrerelease"
  | "allowDowngrade"
  | "disableWebInstaller"
  | "logger"
  | "checkForUpdates"
  | "downloadUpdate"
  | "quitAndInstall"
>;

export function updateDisabledReason(options: {
  packaged: boolean;
  platform: Platform;
  portable: boolean;
  appImage: boolean;
  deb: boolean;
  macSigned: boolean;
}): UpdateState["reason"] {
  if (!options.packaged) return "development";
  if (options.platform === "darwin" && !options.macSigned) return "unsigned-mac";
  if (options.platform === "win32" && options.portable) return "unsupported-package";
  if (options.platform === "linux" && !options.appImage && !options.deb)
    return "unsupported-package";
}

export function hasMacUpdateSignature(executable: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(
      "/usr/bin/codesign",
      ["--display", "--verbose=2", executable],
      { timeout: 5000 },
      (error, _stdout, stderr) =>
        resolve(!error && /^Authority=Developer ID Application:/m.test(stderr)),
    );
  });
}

export class UpdateManager extends EventEmitter {
  state: UpdateState;
  private checking?: Promise<void>;
  private installing?: Promise<void>;

  constructor(
    private readonly updater: UpdateBackend | undefined,
    reason: UpdateState["reason"],
    private readonly log: (message: string) => void,
    private readonly hotfix?: HotfixChannel,
  ) {
    super();
    this.state = reason ? { status: "disabled", reason } : { status: "idle" };
    if (!updater || reason) return;
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = false;
    updater.allowPrerelease = false;
    updater.allowDowngrade = false;
    updater.disableWebInstaller = true;
    updater.logger = {
      info: (message) => log(`Update: ${String(message)}`),
      warn: (message) => log(`Update warning: ${String(message)}`),
      error: (message) => log(`Update error: ${String(message)}`),
    };
    updater.on("checking-for-update", () => this.set({ status: "checking" }));
    updater.on("update-not-available", () => {
      if (!this.hotfix) this.set({ status: "up-to-date" });
    });
    updater.on("update-available", (info) => {
      this.set(
        updater.autoDownload
          ? { status: "downloading", version: info.version, percent: 0 }
          : { status: "available", version: info.version },
      );
    });
    updater.on("download-progress", (progress) =>
      this.set({
        ...this.state,
        status: "downloading",
        percent: Math.max(0, Math.min(100, Math.round(progress.percent))),
      }),
    );
    updater.on("update-downloaded", (info) =>
      this.set({ status: "downloaded", version: info.version, percent: 100 }),
    );
    updater.on("error", (error) => {
      if (!this.hotfix || this.state.status !== "checking") this.fail(error);
    });
  }

  canRollback() {
    return !this.checking && !this.installing && this.state.status !== "downloaded";
  }

  private set(state: UpdateState) {
    if (
      state.status === this.state.status &&
      state.version === this.state.version &&
      state.percent === this.state.percent &&
      state.reason === this.state.reason
    )
      return;
    this.state = state;
    this.emit("change", state);
  }

  private fail(error: unknown) {
    const installing = this.state.status === "installing";
    this.log(`Update failed: ${String(error)}`);
    this.set({ status: "error" });
    if (installing) this.emit("install-failed");
  }

  private async download(version: string, patch?: Patch) {
    this.set({ status: "downloading", version, patch, percent: 0 });
    if (!patch) {
      await this.updater!.downloadUpdate();
      return;
    }
    const verified = await this.hotfix!.download(patch.revision, (percent) =>
      this.set({ ...this.state, percent }),
    );
    this.set({ status: "downloaded", version, percent: 100, patch: verified });
  }

  downloadAvailable(): Promise<void> {
    const { status, version, patch } = this.state;
    if (status !== "available" || !version || this.checking) return Promise.resolve();
    this.checking = this.download(version, patch)
      .catch((error) => this.fail(error))
      .finally(() => {
        this.checking = undefined;
      });
    return this.checking;
  }

  check(autoDownload = true): Promise<void> {
    if (this.checking) return this.checking;
    if (
      !this.updater ||
      ["disabled", "downloading", "downloaded", "installing"].includes(this.state.status)
    )
      return Promise.resolve();
    this.updater.autoDownload = autoDownload;
    this.set({ status: "checking" });
    this.checking = Promise.resolve()
      .then(async () => {
        let releaseError: unknown;
        try {
          const result = await this.updater!.checkForUpdates();
          if (result?.downloadPromise) {
            await result.downloadPromise;
            return;
          }
          if (result?.isUpdateAvailable || this.state.status === "available") return;
        } catch (error) {
          if (!this.hotfix || this.state.status !== "checking") throw error;
          releaseError = error;
        }
        if (!this.hotfix) return;
        const next = await this.hotfix.check();
        if (next) {
          const { version, ...patch } = next;
          if (autoDownload) await this.download(version, patch);
          else this.set({ status: "available", version, patch });
        } else if (releaseError) throw releaseError;
        else this.set({ status: "up-to-date" });
      })
      .catch((error) => this.fail(error))
      .finally(() => {
        this.checking = undefined;
      });
    return this.checking;
  }

  install(prepareToQuit: () => Promise<void>): Promise<void> {
    if (this.installing) return this.installing;
    if (!this.updater || this.state.status !== "downloaded") return Promise.resolve();
    this.set({ ...this.state, status: "installing" });
    this.installing = Promise.resolve()
      .then(async () => {
        // quitAndInstall closes windows before before-quit on some platforms.
        await prepareToQuit();
        if (this.state.patch) this.hotfix!.restart();
        else this.updater!.quitAndInstall(Boolean(this.hotfix), true);
      })
      .catch((error) => this.fail(error))
      .finally(() => {
        this.installing = undefined;
      });
    return this.installing;
  }
}
