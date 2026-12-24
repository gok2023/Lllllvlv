import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { useApp } from "../../runtime/context";
import { useAppTranslation } from "../../i18n";
import { Button } from "../ui/button";
import { OptionSelect } from "../shared/OptionSelect";
import {
  backgroundsForTheme,
  isStrandingScene,
  resolveVisualBackground,
  visualThemes,
} from "../../shared/visual-themes";
import type { DownloadableTheme } from "../../shared/types";

export function ThemeUpdates() {
  return (
    <div className="divide-y">
      <ThemePack theme="death-stranding" />
      <ThemePack theme="nightreign" />
      <ThemePack theme="elysium" />
    </div>
  );
}

function ThemePack({ theme }: { theme: DownloadableTheme }) {
  const { state, run, update } = useApp();
  const { t } = useAppTranslation();
  const selected = resolveVisualBackground(theme, state.settings.visualBackground);
  const [selection, select] = useState(selected ?? "");
  const backgrounds = backgroundsForTheme(theme);
  const { installed, available, status, percent } = state[theme] ?? { status: "idle" };
  const busy = status === "checking" || status === "downloading";
  const active = state.settings.visualTheme === theme && (!backgrounds || selected === selection);
  const preview = installed?.backgrounds[theme === "nightreign" ? "scholar" : selection];
  const description =
    theme === "death-stranding"
      ? "strandingDescription"
      : theme === "nightreign"
        ? "nightreignDescription"
        : "themeDescription";
  const message =
    status === "error"
      ? t("themeFailed")
      : status === "checking"
        ? t("updateChecking")
        : status === "downloading"
          ? t("themeDownloading", { percent: percent ?? 0 })
          : available
            ? t("themeAvailable", {
                version: available.revision,
                size: (available.bytes / 1048576).toFixed(1),
              })
            : status === "current"
              ? t("themeCurrent")
              : installed
                ? t("themeLocal")
                : t(description);
  return (
    <div className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-60">
          <h3>
            {theme === "death-stranding" ? t(theme) : visualThemes[theme].name}
            {installed && ` · T${installed.revision}`}
          </h3>
          <p
            role="status"
            className={`mt-1.5 text-xs ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {message}
          </p>
        </div>
        <Button
          disabled={busy}
          variant={available ? "default" : "outline"}
          onClick={() =>
            void run("theme-update-" + theme, (api) =>
              api.updateTheme(theme, available ? "download" : "check"),
            )
          }
        >
          {busy ? (
            <RefreshCw size={15} className="animate-spin" />
          ) : available ? (
            <Download size={15} />
          ) : (
            <RefreshCw size={15} />
          )}
          {t(
            status === "error"
              ? "themeRetry"
              : status === "downloading"
                ? "themeBusy"
                : available
                  ? installed
                    ? "themeUpgrade"
                    : "downloadTheme"
                  : "checkThemeUpdates",
          )}
        </Button>
      </div>
      {status === "downloading" && (
        <progress
          className="mt-3 h-1 w-full accent-primary"
          max={100}
          value={percent ?? 0}
          aria-label={t("downloadTheme")}
        />
      )}
      {(available || installed) && (
        <p className="mt-3 text-sm whitespace-pre-line">{available?.notes ?? installed?.notes}</p>
      )}
      {installed && preview && (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <img
            className={
              theme === "nightreign"
                ? "aspect-[4/5] w-24 rounded-md object-contain"
                : "aspect-video w-48 rounded-md object-cover"
            }
            src={preview.file}
            alt={isStrandingScene(selection) ? t(selection) : preview.name}
          />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            {backgrounds && (
              <OptionSelect
                label={t("visualBackground")}
                value={selection}
                onValueChange={select}
                options={Object.entries(backgrounds).map(([value, art]) => ({
                  value,
                  label: isStrandingScene(value)
                    ? t(value)
                    : (installed.backgrounds[value]?.name ?? art.name),
                }))}
              />
            )}
            <Button
              variant="outline"
              disabled={active}
              onClick={() =>
                update(
                  backgrounds
                    ? { visualTheme: theme, visualBackground: selection }
                    : { visualTheme: theme },
                )
              }
            >
              {t(active ? "themeApplied" : "applyTheme")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
