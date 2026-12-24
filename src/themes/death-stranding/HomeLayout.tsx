import { useId, type CSSProperties, type ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import { useAppTranslation } from "../../i18n";
import type { SettingsPage } from "../../shared/types";
import { isStrandingScene, strandingDetails, visualThemes } from "../../shared/visual-themes";

type Artwork = Record<string, { file: string }>;
const scenes = visualThemes["death-stranding"];

export function strandingArt(art?: Artwork) {
  if (!art) return undefined;
  return Object.fromEntries(
    Object.keys(strandingDetails)
      .filter((id) => art[id])
      .map((id) => [`--ds-${id}`, `url("${art[id].file}")`]),
  ) as CSSProperties;
}

export function StrandingGallery({ background, art }: { background?: string; art: Artwork }) {
  const { t } = useAppTranslation();
  const id = background && isStrandingScene(background) ? background : scenes.defaultBackground;
  const src = art[id].file;
  return (
    <figure key={src} className="ds-full-scene">
      <div className="ds-picture">
        <img
          src={src}
          alt={t(id)}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      </div>
      <span>{t("strandingUnavailable")}</span>
    </figure>
  );
}

const pages = {
  servers: "fragile",
  players: "sam",
  general: "fog",
  diagnostics: "higgs",
  about: "connection",
} as const;

export function StrandingArt({ section, art }: { section?: SettingsPage; art?: Artwork }) {
  const id = useId();
  const { t } = useAppTranslation();
  if (!section || section === "statistics") return null;
  const src = art?.[pages[section]]?.file;
  if (!src) return null;
  return (
    <figure
      className="ds-art"
      key={src}
      style={{ "--ds-photo": 'url("' + src + '")' } as CSSProperties}
    >
      <img
        alt=""
        src={src}
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
      <button
        type="button"
        className="ds-expand"
        popoverTarget={id}
        aria-label={t("viewStrandingArt")}
      >
        <Maximize2 aria-hidden="true" size={17} strokeWidth={1.6} />
      </button>
      <button
        type="button"
        popover="auto"
        id={id}
        className="ds-full-art"
        aria-label={t("closeStrandingArt")}
        onClick={(event) => event.currentTarget.hidePopover()}
      >
        <img alt="" src={src} />
      </button>
    </figure>
  );
}

export function StrandingHomeLayout({
  heading,
  subtitle,
  action,
  content,
  footer,
}: {
  heading: ReactNode;
  subtitle: ReactNode;
  action: ReactNode;
  content: ReactNode;
  footer: ReactNode;
}) {
  const { t } = useAppTranslation();
  return (
    <div className="ds-home">
      <div className="ds-landscape" aria-hidden="true">
        <div className="ds-picture" />
        <div className="ds-traces" />
      </div>
      <div className="ds-stations">
        <header>
          <div className="ds-wordmark" aria-hidden="true">
            <span>DEATH</span> <span>STRANDING</span>
          </div>
          <div className="ds-heading">
            {heading}
            <p>{subtitle}</p>
          </div>
          <p className="ds-pack-hint">{t("strandingHint")}</p>
        </header>
        <div className="ds-services">
          {content}
          {action}
        </div>
        {footer}
      </div>
    </div>
  );
}
