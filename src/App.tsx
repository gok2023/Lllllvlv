import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { AppContext, useDesktopActions, useRuntime } from "./runtime/context";
import { useAppTranslation } from "./i18n";
import {
  resolveVisualTheme,
  resolveVisualBackground,
  backgroundsForTheme,
} from "./shared/visual-themes";

export function App() {
  const runtime = useRuntime();
  const { data: state } = useQuery(runtime.stateOptions);
  const actions = useDesktopActions(runtime);
  const { t, locale, errorText } = useAppTranslation();
  const surface = new URLSearchParams(location.search).get("surface");
  const popup = surface === "servers" || surface === "playback";
  const theme = state?.settings.theme ?? "system";
  const visualTheme = resolveVisualTheme(state?.settings.visualTheme);
  const artwork = state?.elysium?.installed?.backgrounds;
  const stranding = state?.["death-stranding"]?.installed?.backgrounds;
  const font = visualTheme === "death-stranding" ? stranding?.strands.file : undefined;
  useEffect(() => {
    if (!font) return;
    const face = new FontFace("Lllllvlv Strands", `url("${font}")`, {
      display: "swap",
      ascentOverride: "100%",
      descentOverride: "20%",
      lineGapOverride: "0%",
    });
    document.fonts.add(face);
    return () => {
      document.fonts.delete(face);
    };
  }, [font]);
  const pathname = useLocation({ select: (location) => location.pathname });
  const { clearError } = actions;
  useEffect(() => clearError(), [pathname, clearError]);
  useLayoutEffect(() => {
    document.documentElement.dataset.visualTheme = visualTheme;
  }, [visualTheme]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const keys = [
      "image",
      "position",
      "art-tint",
      "content-tint",
      "control-tint",
      "mask",
      "foreground",
      "muted-foreground",
    ];
    const backgrounds = backgroundsForTheme(visualTheme);
    const id = resolveVisualBackground(visualTheme, state?.settings.visualBackground);
    if (id && (visualTheme !== "death-stranding" || stranding?.[id]))
      root.dataset.visualBackground = id;
    else delete root.dataset.visualBackground;
    const preset =
      id && backgrounds
        ? ((visualTheme === "elysium" ? artwork?.[id] : undefined) ?? backgrounds[id])
        : undefined;
    if (!id || !preset) {
      keys.forEach((key) => root.style.removeProperty(`--theme-background-${key}`));
      return;
    }
    const file = visualTheme === "death-stranding" ? stranding?.[id]?.file : preset.file;
    root.style.setProperty(
      "--theme-background-image",
      file ? `url("${new URL(file, document.baseURI).href}")` : "none",
    );
    root.style.setProperty("--theme-background-position", preset.position);
    root.style.setProperty("--theme-background-art-tint", preset.artTint);
    root.style.setProperty("--theme-background-content-tint", preset.contentTint);
    root.style.setProperty("--theme-background-control-tint", preset.controlTint);
    root.style.setProperty("--theme-background-mask", preset.mask);
    root.style.setProperty("--theme-background-foreground", preset.foreground);
    root.style.setProperty("--theme-background-muted-foreground", preset.mutedForeground);
  }, [visualTheme, state?.settings.visualBackground, artwork, stranding]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && systemTheme.matches),
      );
    sync();
    systemTheme.addEventListener("change", sync);
    return () => systemTheme.removeEventListener("change", sync);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    document.title = t(surface === "servers" ? "chooseServer" : "brand");
  }, [locale, surface, t]);
  const hasError = Boolean(actions.error);
  useEffect(() => {
    if (!popup) void runtime.api.showError(hasError).catch(() => {});
  }, [runtime, popup, hasError]);
  if (!state)
    return (
      <main className="flex min-h-[60vh] items-center justify-center gap-3 text-muted-foreground">
        <LoaderCircle className="animate-spin" />
        {t("loading", { name: t("brand") })}
        {actions.error && <p role="alert">{errorText(actions.error)}</p>}
      </main>
    );
  return (
    <AppContext.Provider value={{ state, runtime, ...actions }}>
      <Outlet />
    </AppContext.Provider>
  );
}
