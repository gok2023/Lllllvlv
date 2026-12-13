import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "../ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import type { AppState } from "../../shared/types";
import type { RunAction } from "../../ui";
import { useAppTranslation } from "../../i18n";

export function UpdateSettings({ state, run }: { state: AppState; run: RunAction }) {
  const { t } = useAppTranslation();
  const [confirmRestart, setConfirmRestart] = useState<"install" | "rollback" | null>(null);
  const update = state.updates;
  const busy = ["checking", "downloading", "installing"].includes(update.status);
  const install = () => void run("install-update", (api) => api.installUpdate());
  const status = (() => {
    switch (update.status) {
      case "disabled":
        return t(update.reason === "development" ? "updateDevelopment" : "updateManual");
      case "checking":
        return t("updateChecking");
      case "up-to-date":
        return t("updateCurrent");
      case "downloading":
        return t("updateDownloading", {
          version: update.version ?? "",
          percent: update.percent ?? 0,
        });
      case "downloaded":
        if (update.patch)
          return t("patchDownloaded", {
            version: update.version ?? "",
            size: Math.ceil(update.patch.bytes / 1024),
          });
        return t("updateDownloaded", { version: update.version ?? "" });
      case "installing":
        return t("updateInstalling");
      case "error":
        return t("updateFailed");
      default:
        return t("updateAutomaticDescription");
    }
  })();
  return (
    <div className="mt-8 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h3>{t("softwareUpdates")}</h3>
          <p
            role="status"
            className={`mt-1.5 text-xs ${update.status === "error" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {status}
          </p>
        </div>
        {update.status === "disabled" ? (
          <Button
            variant="outline"
            onClick={() => void run("releases", (api) => api.openReleases())}
          >
            {t("downloadLatest")}
          </Button>
        ) : (
          <Button
            variant={update.status === "downloaded" ? "default" : "outline"}
            disabled={busy}
            onClick={() => {
              if (update.status !== "downloaded")
                void run("check-updates", (api) => api.checkForUpdates());
              else if (state.playback.status === "idle") install();
              else setConfirmRestart("install");
            }}
          >
            {update.status === "downloaded" ? (
              <Download size={15} />
            ) : (
              <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
            )}
            {t(
              update.status === "downloaded" || update.status === "installing"
                ? "restartUpdate"
                : "checkUpdates",
            )}
          </Button>
        )}
      </div>
      {update.patch && (
        <p className="mt-3 whitespace-pre-line text-sm">
          {update.patch.notes
            .split(/\n\n(?=P\d+ · )/)
            .filter((line) => {
              const revision = /^P(\d+) · /.exec(line);
              return !revision || Number(revision[1]) > (state.hotfix?.revision ?? 0);
            })
            .join("\n\n")}
        </p>
      )}
      {!!state.hotfix?.history.length && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium">{t("patchHistory")}</summary>
          <ol className="mt-3 max-h-64 space-y-3 overflow-y-auto">
            {state.hotfix.history.map((entry) => (
              <li key={entry.revision} className="flex items-baseline gap-3">
                <span className="shrink-0 font-semibold text-primary">P{entry.revision}</span>
                <div className="whitespace-pre-line text-muted-foreground">
                  {entry.restore && <p>{t("patchRestored", { version: entry.restore })}</p>}
                  {entry.notes}
                </div>
              </li>
            ))}
          </ol>
        </details>
      )}
      {state.hotfix?.recovered && (
        <p className="mt-2 text-xs text-muted-foreground">{t("patchRecovered")}</p>
      )}
      {!!state.hotfix?.revision && update.status !== "downloaded" && (
        <Button
          className="mt-3"
          variant="outline"
          disabled={busy}
          onClick={() => setConfirmRestart("rollback")}
        >
          {t("patchRollback")}
        </Button>
      )}
      <AlertDialog
        open={!!confirmRestart}
        onOpenChange={(open) => {
          if (!open) setConfirmRestart(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(confirmRestart === "rollback" ? "patchRollback" : "restartUpdate")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                confirmRestart === "rollback" ? "patchRollbackDescription" : "updateStopsPlayback",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            {confirmRestart === "rollback" ? (
              <AlertDialogAction
                onClick={() => void run("rollback-hotfix", (api) => api.rollbackHotfix())}
              >
                {t("patchRollback")}
              </AlertDialogAction>
            ) : (
              <AlertDialogAction onClick={install}>{t("restartUpdate")}</AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
