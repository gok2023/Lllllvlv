import { useId, useState } from "react";
import {
  ChevronDown,
  Download,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useAppTranslation } from "../../i18n";
import { cn } from "../../lib/utils";
import type { MessageKey } from "../../shared/i18n";
import {
  cinemaPlayerId,
  type CinemaAction,
  type CinemaIssue,
  type CinemaState,
} from "../../shared/mpv-cinema";
import type { RunAction } from "../../ui";
import { PlayerIcon } from "../shared/IntegrationIcon";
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
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { RadioGroupItem } from "../ui/radio-group";

const errors: Record<CinemaIssue, MessageKey> = {
  network: "cinemaNetwork",
  integrity: "cinemaIntegrity",
  storage: "cinemaStorage",
  busy: "cinemaBusy",
  unsupported: "cinemaUnsupported",
  ai: "cinemaFailureAI",
  access: "cinemaAccess",
  changed: "cinemaChanged",
};
const outcomes: Record<NonNullable<CinemaState["outcome"]>, MessageKey> = {
  cancelled: "cinemaCancelled",
  "rolled-back": "cinemaRolledBack",
  uninstalled: "cinemaUninstalled",
  installed: "cinemaAdded",
  "ai-ready": "cinemaAIReady",
  "ai-removed": "cinemaAIRemoved",
};
function size(bytes: number) {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + " GiB";
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + " MiB";
  return Math.ceil(bytes / 1024) + " KiB";
}
type Confirmation = { action: CinemaAction; title: string; description: string };

export function CinemaPlayer({
  cinema,
  run,
  selected,
}: {
  cinema: CinemaState;
  run: RunAction;
  selected: boolean;
}) {
  const { t } = useAppTranslation();
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const { status, installed, available, previous, received = 0, total = 0 } = cinema;
  const busy = !["idle", "available", "current", "error"].includes(status);
  const percent = total ? Math.min(100, Math.floor((received * 100) / total)) : 0;
  const stage =
    status === "checking"
      ? t("cinemaChecking")
      : status === "downloading"
        ? t("cinemaDownload", { received: size(received), total: size(total), percent })
        : status === "compiling"
          ? t("cinemaCompiling", { index: cinema.model ?? 1 })
          : status === "removing"
            ? t("cinemaRemoving")
            : t("cinemaInstalling");
  const update = available && installed && available.revision !== installed.revision;
  const mainAction = !installed
    ? t("cinemaInstall")
    : update
      ? t("cinemaRelease", { revision: available.revision })
      : installed.damaged && available
        ? t("cinemaRepair")
        : t("checkUpdates");
  const execute = (action: CinemaAction) =>
    void run("cinema-" + action, (desktop) => desktop.manageCinema(action));
  const ask = (action: CinemaAction, title: string, description: string) =>
    setConfirmation({ action, title, description });
  const primary = () => {
    if (installed && !available) execute("check");
    else if (available?.rebuildAI)
      ask("install", mainAction, t("cinemaAIWarning", { size: size(available.bytes) }));
    else execute("install");
  };
  const aiAction = installed?.ai ? t("cinemaRebuildAI") : t("cinemaInstallAI");
  const description = busy
    ? stage
    : available
      ? t(available.bytes ? "cinemaAvailable" : "cinemaConfigOnly", {
          revision: available.revision,
          size: size(available.bytes),
        })
      : installed?.damaged
        ? t("cinemaDamaged")
        : cinema.outcome && (cinema.outcome !== "installed" || selected)
          ? t(outcomes[cinema.outcome], { revision: installed?.revision ?? 0 })
          : !installed
            ? t("cinemaIntro")
            : status === "current" && cinema.outcome !== "installed"
              ? t("cinemaCurrent")
              : !selected
                ? t("cinemaReady")
                : t(installed.ai ? "cinemaKeys" : "cinemaBaseKeys");
  const details = (
    <>
      {installed ? (
        <RadioGroupItem id={id} value={cinemaPlayerId} />
      ) : (
        <span aria-hidden="true" className="size-4 shrink-0" />
      )}
      <PlayerIcon kind="mpv" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-semibold">mpv Cinema</span>
          <span className="text-xs font-normal text-muted-foreground">
            {installed
              ? "M" + installed.revision + " · " + t(installed.ai ? "cinemaAIOn" : "cinemaBase")
              : t("cinemaIndependent") + " · Windows x64"}
          </span>
        </span>
        <span
          role="status"
          className={cn(
            "mt-1.5 block text-xs font-normal text-muted-foreground wrap-anywhere",
            available && "text-primary",
          )}
        >
          {description}
        </span>
      </span>
      {selected && installed && (
        <span className="shrink-0 text-[11px] font-normal text-primary">{t("default")}</span>
      )}
    </>
  );
  return (
    <div className="min-w-0 border-b py-1">
      <div className="flex flex-wrap items-center gap-2">
        {installed ? (
          <Label
            htmlFor={id}
            className={cn(
              "min-w-0 flex-1 basis-64 cursor-pointer gap-3 rounded-lg px-3 py-3.5",
              selected && "bg-accent",
            )}
          >
            {details}
          </Label>
        ) : (
          <div className="flex min-w-0 flex-1 basis-64 items-center gap-3 px-3 py-3.5">
            {details}
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {busy ? (
            <Button
              size="sm"
              variant="outline"
              disabled={!cinema.cancellable}
              onClick={() => execute("cancel")}
            >
              <LoaderCircle className="motion-safe:animate-spin" />
              {t("cancel")}
            </Button>
          ) : (
            <Button
              size="sm"
              variant={!installed || available ? "default" : "outline"}
              onClick={primary}
            >
              {installed && !available ? <RefreshCw /> : <Download />}
              {mainAction}
            </Button>
          )}
          {installed && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={expanded}
              aria-controls={id + "-details"}
              onClick={() => setExpanded((value) => !value)}
            >
              {t(expanded ? "cinemaCollapse" : "cinemaManage")}
              <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} />
            </Button>
          )}
        </div>
      </div>
      {status === "downloading" && (
        <div
          className="mx-3 mb-2 h-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={stage}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-primary motion-safe:transition-[width]"
            style={{ width: percent + "%" }}
          />
        </div>
      )}
      {cinema.issue && (
        <p role="alert" className="px-3 pb-2 text-sm text-destructive">
          {t(errors[cinema.issue])}
        </p>
      )}
      {cinema.saved && (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2 text-xs text-muted-foreground">
          {t("cinemaSaved")}
          <Button variant="link" size="sm" onClick={() => execute("folder")}>
            {t("cinemaFolder")}
          </Button>
        </div>
      )}
      {available && (
        <p className="px-3 pb-2 text-xs leading-relaxed text-muted-foreground wrap-anywhere">
          {available.notes}
        </p>
      )}
      {installed && expanded && (
        <div
          id={id + "-details"}
          className="mx-3 mb-3 space-y-3 border-l-2 border-primary/40 py-1 pl-4"
        >
          {!available && (
            <p className="text-xs leading-relaxed text-muted-foreground wrap-anywhere">
              {installed.notes}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm font-medium">{t("cinemaAI")}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {installed.ai
                  ? t("cinemaKeys")
                  : t("cinemaAIDetails", { size: size(installed.aiBytes) })}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                ask("install-ai", aiAction, t("cinemaAIWarning", { size: size(installed.aiBytes) }))
              }
            >
              {installed.ai ? <RefreshCw /> : <Download />}
              {aiAction}
            </Button>
            {installed.ai && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => ask("remove-ai", t("cinemaRemoveAI"), t("cinemaRemoveAIWarning"))}
              >
                {t("cinemaRemoveAI")}
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 border-t pt-2">
            <Button size="sm" variant="ghost" onClick={() => execute("folder")}>
              <FolderOpen />
              {t("cinemaFolder")}
            </Button>
            {previous && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  ask(
                    "rollback",
                    t("cinemaRollback", { revision: previous }),
                    t("cinemaRollbackWarning"),
                  )
                }
              >
                <RotateCcw />
                {t("cinemaRollback", { revision: previous })}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={busy}
              onClick={() => ask("uninstall", t("cinemaUninstall"), t("cinemaUninstallWarning"))}
            >
              <Trash2 />
              {t("cinemaUninstall")}
            </Button>
          </div>
        </div>
      )}
      <AlertDialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open) setConfirmation(undefined);
        }}
      >
        {confirmation && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirmation.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirmation.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction disabled={busy} onClick={() => execute(confirmation.action)}>
                {confirmation.title}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
