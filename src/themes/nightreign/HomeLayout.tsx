import { useId, type CSSProperties, type ReactNode } from "react";
import { useAppTranslation } from "../../i18n";
import { nightreignPortraits as portraits } from "../../shared/visual-themes";

export function nightreignArt(base: string, installed?: Record<string, { file: string }>) {
  return Object.fromEntries(
    portraits.map((name) => [
      `--nr-${name}`,
      `url("${installed?.[name]?.file ?? new URL(`./themes/nightreign/${name}.webp`, base).href}")`,
    ]),
  ) as CSSProperties;
}

export function NightreignGallery() {
  return (
    <div className="nr-gallery" aria-hidden="true">
      {portraits.map((name) => (
        <div key={name} style={{ backgroundImage: `var(--nr-${name})` }} />
      ))}
    </div>
  );
}

export function NightreignPortrait({ collapsed }: { collapsed: boolean }) {
  const { locale } = useAppTranslation();
  const id = useId();
  const label =
    locale === "zh"
      ? collapsed
        ? "查看铁之眼全图"
        : "查看守护者全图"
      : collapsed
        ? "View Ironeye artwork"
        : "View Guardian artwork";
  return (
    <div className="nr-portrait" data-character={collapsed ? "ironeye" : "guardian"}>
      <button
        type="button"
        popoverTarget={id}
        className="nr-portrait-open"
        aria-label={label}
        title={label}
      />
      <button
        type="button"
        id={id}
        popover="auto"
        className="nr-portrait-full"
        aria-label={locale === "zh" ? "关闭全图" : "Close artwork"}
        onClick={(event) => event.currentTarget.hidePopover()}
      />
    </div>
  );
}

export function NightreignHomeLayout({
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
  return (
    <div className="nr-home">
      <header>
        <div className="nr-kicker">Lllllvlv　/　Nightreign</div>
        {heading}
        <p>{subtitle}</p>
      </header>
      <div className="nr-list">
        {content}
        <div className="nr-manage">{action}</div>
      </div>
      <div className="nr-footer">{footer}</div>
    </div>
  );
}
