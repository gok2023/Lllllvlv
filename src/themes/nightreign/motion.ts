import { useLayoutEffect, type RefObject } from "react";
import type { SettingsPage } from "../../shared/types";

type Scene = "home" | SettingsPage;
const pending = new Map<Scene, number>();

// Shuffle pairs independently so a frequently visited scene gets both directions.
function drawDirection(scene: Scene) {
  const next = pending.get(scene);
  if (next !== undefined) {
    pending.delete(scene);
    return next;
  }
  const direction = Math.random() < 0.5 ? -1 : 1;
  pending.set(scene, -direction);
  return direction;
}

export function useNightreignEntrance(ref: RefObject<HTMLElement | null>, scene?: Scene) {
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host || !scene) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    const frame = host instanceof HTMLIFrameElement ? host : null;
    const animations: Animation[] = [];
    let observer: MutationObserver | undefined;
    const cancel = () => {
      observer?.disconnect();
      for (const animation of animations) animation.cancel();
    };
    const enter = () => {
      if (reduced.matches) return;
      const doc = frame ? frame.contentDocument : host.ownerDocument;
      if (!doc?.body) return;
      // A freshly loaded statistics frame receives the theme via postMessage after load.
      // Animating before the theme creates its pseudo-element silently loses the first entrance.
      if (doc.documentElement.dataset.visualTheme !== "nightreign") {
        observer ??= new MutationObserver(enter);
        observer.observe(doc.documentElement, { attributeFilter: ["data-visual-theme"] });
        return;
      }
      observer?.disconnect();
      const narrow = window.innerWidth < 1100;
      const banner = narrow && !frame && scene !== "home";
      const target = banner ? host.querySelector(":scope > div") : frame ? doc.body : host;
      if (!target?.animate) return;
      const direction = drawDirection(scene);
      const distance = narrow || scene === "home" ? 0.035 : 0.05;
      const start = 1 + direction * distance;
      const layers = scene === "home" ? ["::before", "::after"] : [frame ? "::after" : "::before"];
      for (const pseudoElement of layers) {
        animations.push(
          target.animate(
            [{ transform: `scale(${start})`, opacity: 0.62 }, { transform: "scale(1)" }],
            { pseudoElement, duration: narrow ? 320 : 400, easing: "cubic-bezier(0, 0, 0.3, 1)" },
          ),
        );
      }
    };
    const doc = frame?.contentDocument;
    if (frame && (doc?.readyState !== "complete" || doc.URL === "about:blank")) {
      frame.addEventListener("load", enter, { once: true });
    } else {
      enter();
    }
    reduced.addEventListener("change", cancel);
    return () => {
      frame?.removeEventListener("load", enter);
      reduced.removeEventListener("change", cancel);
      cancel();
    };
  }, [ref, scene]);
}
