import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Globe2,
  Home,
  ListVideo,
  LoaderCircle,
  Plus,
  RefreshCw,
  RefreshCcwDot,
  Settings2,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { BrandName } from "../shared/Brand";
import { SiteIcon } from "../shared/SiteIcon";
import type { Server } from "../../shared/types";
import { localizeError } from "../../shared/i18n";
import { serverLabel } from "../../shared/servers";
import { useAppTranslation } from "../../i18n";
import { useApp } from "../../runtime/context";
import { settingsPaths, pageFromPath } from "../../routing";
import { StatisticsFrame } from "../../pages/SettingsPages";
import { nightreignArt, NightreignGallery } from "../../themes/nightreign/HomeLayout";
import { strandingArt, StrandingGallery } from "../../themes/death-stranding/HomeLayout";
import { useNightreignEntrance } from "../../themes/nightreign/motion";
import { settingsDrafts } from "../../runtime/settings-drafts";

export function BrowserShell() {
  const { state, run, error: actionError, clearError } = useApp();
  const { t, locale, errorText } = useAppTranslation();
  const error = actionError ? errorText(actionError) : "";
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const page = pageFromPath(pathname);
  const [settingsOpened, setSettingsOpened] = useState(page === "settings");
  const [statisticsOpened, setStatisticsOpened] = useState(pathname === settingsPaths.statistics);
  const [previousPath, setPreviousPath] = useState(pathname);
  const [settingsPath, setSettingsPath] = useState(
    page === "settings" ? pathname : settingsPaths[state.settingsPage],
  );
  // Only a route change may reopen a closed tab or mount the statistics frame.
  if (pathname !== previousPath) {
    setPreviousPath(pathname);
    if (page === "settings") {
      setSettingsPath(pathname);
      setSettingsOpened(true);
      if (pathname === settingsPaths.statistics) setStatisticsOpened(true);
    }
  }
  const [enjoyBackground, setEnjoyBackground] = useState(false);
  const nightreign = state.settings.visualTheme === "nightreign";
  const stranding = state.settings.visualTheme === "death-stranding";
  const scenes = state["death-stranding"]?.installed?.backgrounds;
  const shell = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const remember = () => {
      const active = document.activeElement;
      lastFocus.current =
        active instanceof HTMLElement && shell.current?.contains(active) ? active : null;
    };
    const restore = () => {
      const node = lastFocus.current;
      if (node?.isConnected && document.activeElement === document.body && !node.closest("[inert]"))
        node.focus({ preventScroll: true });
    };
    window.addEventListener("blur", remember);
    window.addEventListener("focus", restore);
    return () => {
      window.removeEventListener("blur", remember);
      window.removeEventListener("focus", restore);
    };
  }, []);
  const positions = useRef(new Map<string, number>());
  const playing = state.playback.status === "playing" && state.settings.fullscreen;
  useLayoutEffect(() => {
    const host = content.current;
    if (!host || page === "library" || pathname === settingsPaths.statistics) return;
    const memory = positions.current;
    const top = memory.get(pathname);
    host.dataset.arrival = top === undefined ? "fresh" : "resume";
    host.scrollTop = top ?? 0;
    const remember = () => memory.set(pathname, host.scrollTop);
    host.addEventListener("scroll", remember, { passive: true });
    return () => {
      host.removeEventListener("scroll", remember);
      if (!memory.has(pathname)) memory.set(pathname, 0);
      delete host.dataset.arrival;
    };
  }, [pathname, page]);
  useEffect(() => {
    const node = shell.current;
    const sync = () => node?.toggleAttribute("data-quiet", document.hidden || playing);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [playing]);
  useNightreignEntrance(shell, nightreign && page === "home" ? "home" : undefined);
  const portraits = state.nightreign?.installed?.backgrounds;
  const artwork = useMemo(
    () =>
      nightreign && typeof document !== "undefined"
        ? nightreignArt(document.baseURI, portraits)
        : undefined,
    [nightreign, portraits],
  );
  const canEnjoy =
    page === "home" &&
    (nightreign || (stranding && !!scenes) || state.settings.visualTheme === "elysium");
  const showingBackground = enjoyBackground && canEnjoy;
  const enjoyTrigger = useRef<HTMLButtonElement>(null);
  const enjoyLayer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showingBackground) enjoyLayer.current?.focus();
  }, [showingBackground]);
  useEffect(() => {
    if (!showingBackground) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setEnjoyBackground(false);
        requestAnimationFrame(() => enjoyTrigger.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showingBackground]);
  const go = (next: "home" | "setup" | "settings", section = state.settingsPage) => {
    setEnjoyBackground(false);
    clearError();
    if (next === "settings")
      void navigate({
        to: section === state.settingsPage ? settingsPath : settingsPaths[section],
      });
    else if (next === "setup") void navigate({ to: "/setup", search: { step: "welcome" } });
    else void navigate({ to: "/" });
  };
  const open = (server: Server) => {
    setEnjoyBackground(false);
    clearError();
    void navigate({ to: "/library/$serverId", params: { serverId: server.id } });
  };
  const closeTab = (id: string) => {
    void run("close-tab", (desktop) => desktop.closeServer(id));
  };
  const active = state.settings.servers.find((server) => server.id === state.browser.serverId);
  const mediaActive =
    state.playback.status === "playing" ||
    state.playback.status === "paused" ||
    state.playback.status === "external" ||
    state.playback.status === "preparing";
  const mediaError = Boolean(state.playback.error || state.playback.syncError);
  const connection =
    state.webStatus === "loading"
      ? t("connecting")
      : state.webStatus === "error"
        ? t("connectionFailed")
        : state.adapterStatus === "sign-in"
          ? t("signInRequired")
          : state.adapterStatus === "ready"
            ? t("ready")
            : state.adapterStatus === "error"
              ? t("adapterFailed")
              : t("pageReady");
  const locationText =
    page === "library" && active
      ? state.browser.url.startsWith("http")
        ? state.browser.url
        : active.url
      : `lllllvlv://${page}`;
  const loadingPage = page === "library" && state.webStatus === "loading";
  return (
    <div
      className={`browser-shell flex h-screen flex-col overflow-hidden platform-${state.platform} ${state.fullscreen ? "fullscreen" : ""}`}
      ref={shell}
      style={stranding ? strandingArt(scenes) : artwork}
      data-scene={nightreign || stranding ? page : undefined}
    >
      {state.settings.visualTheme === "elysium" && (
        <div className="elysium-owned-background" aria-hidden="true" />
      )}
      {canEnjoy && (
        <Button
          inert={showingBackground}
          ref={enjoyTrigger}
          variant="ghost"
          size="icon"
          className="elysium-enjoy-trigger"
          aria-label={locale === "zh" ? "欣赏背景" : "Enjoy background"}
          title={locale === "zh" ? "欣赏背景" : "Enjoy background"}
          onClick={() => setEnjoyBackground(true)}
        >
          <ImageIcon size={18} />
        </Button>
      )}
      {showingBackground && (
        <div
          ref={enjoyLayer}
          className="elysium-enjoy-overlay"
          role="button"
          tabIndex={0}
          aria-label={locale === "zh" ? "退出背景欣赏" : "Exit background view"}
          onKeyDown={(event) => {
            if (stranding && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              event.currentTarget.click();
            }
          }}
          onClick={(event) => {
            event.stopPropagation();
            setEnjoyBackground(false);
            requestAnimationFrame(() => enjoyTrigger.current?.focus());
          }}
        >
          {nightreign && <NightreignGallery />}
          {stranding && scenes && (
            <StrandingGallery background={state.settings.visualBackground} art={scenes} />
          )}
        </div>
      )}
      <header inert={showingBackground} className="browser-chrome">
        <div className="tab-strip">
          <nav className="tabs" aria-label={t("appHome")}>
            <Button
              variant="ghost"
              className={`browser-tab home-tab ${page === "home" || page === "setup" ? "active" : ""}`}
              aria-current={page === "home" || page === "setup" ? "page" : undefined}
              title={t("appHome")}
              onClick={() => go("home")}
            >
              <img src="./icon.png" alt="" width={18} height={18} />
              <BrandName />
            </Button>
            {state.browser.openServerIds
              .map((id) => state.settings.servers.find((server) => server.id === id))
              .filter((server): server is Server => Boolean(server))
              .map((server) => (
                <div
                  className={`browser-tab server-tab ${page === "library" && active?.id === server.id ? "active" : ""}`}
                  key={server.id}
                  title={serverLabel(server)}
                  onClick={() => open(server)}
                >
                  <Button
                    variant="ghost"
                    className="tab-select text-xs"
                    aria-current={
                      page === "library" && active?.id === server.id ? "page" : undefined
                    }
                    title={serverLabel(server)}
                    aria-busy={
                      state.browser.serverId === server.id && state.webStatus === "loading"
                    }
                  >
                    {state.browser.serverId === server.id && state.webStatus === "loading" ? (
                      <LoaderCircle
                        size={15}
                        className="animate-spin"
                        aria-label={t("loading", { name: serverLabel(server) })}
                      />
                    ) : (
                      <SiteIcon
                        src={state.serverFavicons[server.id]}
                        providerId={server.providerId}
                      />
                    )}
                    <span>{serverLabel(server)}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="tab-close"
                    aria-label={t("closeTab", { name: serverLabel(server) })}
                    onClick={(event) => {
                      event.stopPropagation();
                      closeTab(server.id);
                    }}
                  >
                    <X size={13} />
                  </Button>
                </div>
              ))}
            {settingsOpened && (
              <div
                className={`browser-tab settings-tab ${page === "settings" ? "active" : ""}`}
                onClick={() => go("settings")}
              >
                <Button
                  variant="ghost"
                  className="tab-select text-xs"
                  aria-current={page === "settings" ? "page" : undefined}
                >
                  <Settings2 size={15} />
                  <span>{t("settings")}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="tab-close"
                  aria-label={t("closeTab", { name: t("settings") })}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSettingsOpened(false);
                    setStatisticsOpened(false);
                    settingsDrafts.clear();
                    setSettingsPath(settingsPaths[state.settingsPage]);
                    if (page === "settings") go("home");
                  }}
                >
                  <X size={13} />
                </Button>
              </div>
            )}
          </nav>
          <Button
            variant="ghost"
            size="icon"
            className="new-tab"
            aria-label={t("newTab")}
            aria-haspopup="dialog"
            aria-expanded={state.serverPopupOpen}
            onClick={(event) => {
              const { x, y, width, height } = event.currentTarget.getBoundingClientRect();
              void run("server-menu", (desktop) =>
                desktop.toggleServerPopup({ x, y, width, height }),
              );
            }}
          >
            <Plus size={18} />
          </Button>
          <div className="drag-space" />
        </div>
        <div className="toolbar">
          <div className="navigation">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("back")}
              disabled={page !== "library" || !state.browser.canGoBack}
              onClick={() => void run("back", (desktop) => desktop.navigate("back"))}
            >
              <ArrowLeft size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("forward")}
              disabled={page !== "library" || !state.browser.canGoForward}
              onClick={() => void run("forward", (desktop) => desktop.navigate("forward"))}
            >
              <ArrowRight size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t(loadingPage ? "stopLoading" : "reload")}
              disabled={page !== "library"}
              onClick={() =>
                void run("navigation", (desktop) =>
                  desktop.navigate(loadingPage ? "stop" : "reload"),
                )
              }
            >
              {loadingPage ? <X size={18} /> : <RefreshCw size={17} />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("forceReload")}
              title={t("forceReload")}
              disabled={page !== "library"}
              onClick={() => void run("navigation", (desktop) => desktop.navigate("forceReload"))}
            >
              <RefreshCcwDot size={17} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("appHome")}
              disabled={page === "home"}
              onClick={() => go("home")}
            >
              <Home size={17} />
            </Button>
          </div>
          <div className="address-bar">
            {page === "library" ? (
              <Globe2 size={15} />
            ) : (
              <img src="./icon.png" width={16} height={16} alt="" />
            )}
            <Input readOnly aria-label={t("address")} value={locationText} spellCheck={false} />
            {page === "library" && (
              <span
                className="flex shrink-0 items-center gap-1.5 overflow-hidden text-[11px] text-muted-foreground text-ellipsis whitespace-nowrap max-[1000px]:hidden"
                title={connection}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    state.adapterStatus === "ready" && state.webStatus === "ready"
                      ? "bg-[#2a8d64]"
                      : "bg-muted-foreground",
                  )}
                />
                {connection}
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size={state.playback.status === "preparing" ? "default" : "icon"}
            className={cn(
              "relative",
              state.playback.status === "preparing" && "gap-2 px-3",
              (mediaActive || state.playbackPopupOpen) && "bg-accent text-primary",
            )}
            title={
              mediaError
                ? localizeError(locale, state.playback.error || state.playback.syncError)
                : t("playbackInfo")
            }
            aria-label={t("playbackInfo")}
            aria-expanded={state.playbackPopupOpen}
            aria-haspopup="dialog"
            onClick={(event) => {
              const { x, y, width, height } = event.currentTarget.getBoundingClientRect();
              void run("playback-popup", (desktop) =>
                desktop.togglePlaybackPopup({ x, y, width, height }),
              );
            }}
          >
            {state.playback.status === "preparing" ? (
              <>
                <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" />
                <span className="text-xs" role="status">
                  {t("preparing")}
                </span>
              </>
            ) : (
              <ListVideo size={20} />
            )}
            {state.playback.status !== "preparing" && (mediaActive || mediaError) && (
              <span
                className={cn(
                  "absolute right-1 bottom-1 size-1.5 rounded-full border border-(--toolbar)",
                  mediaError ? "bg-destructive" : "bg-primary",
                )}
              />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn("relative", page === "settings" && "bg-accent text-primary")}
            aria-label={t("openSettings")}
            onClick={() => go("settings")}
          >
            <Settings2 size={19} />
            {["available", "downloaded"].includes(state.updates.status) && (
              <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" />
            )}
          </Button>
        </div>
      </header>
      <main
        ref={content}
        inert={showingBackground}
        className={`relative min-h-0 flex-1 ${pathname === settingsPaths.statistics ? "overflow-hidden" : "overflow-auto"} ${page === "library" ? "flex flex-col" : ""}`}
      >
        {(error || (state.webError && page === "library")) && (
          <div
            className="flex h-16 min-h-16 items-center gap-2.5 border-b bg-card px-5 py-3.5 text-destructive [&>span]:min-w-0 [&>span]:flex-1 [&>button]:ml-auto"
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{error || errorText(state.webError)}</span>
            <Button
              variant="link"
              onClick={() => {
                if (error) clearError();
                else void run("reload", (api) => api.navigate("reload"));
              }}
            >
              {error ? t("close") : t("reload")}
            </Button>
          </div>
        )}
        <Outlet />
        {statisticsOpened && <StatisticsFrame visible={pathname === settingsPaths.statistics} />}
      </main>
    </div>
  );
}
