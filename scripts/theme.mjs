import { createHash, createPublicKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  elysiumBackgrounds,
  nightreignPortraits,
  strandingAssets,
  strandingDetails,
  visualThemes,
} from "../src/shared/visual-themes.ts";

const [output, notes, theme = "elysium", assets] = process.argv.slice(2);
if (
  !output ||
  !notes?.trim() ||
  !["elysium", "nightreign", "death-stranding"].includes(theme) ||
  (theme === "death-stranding" && !assets)
)
  throw new Error(
    'Usage: node scripts/theme.mjs <themes checkout> "notes" [elysium|nightreign|death-stranding <artwork directory>]',
  );
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync("artifacts/private/hotfix.pem");
const { pem } = JSON.parse(readFileSync("electron/hotfix-key.json", "utf8"));
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("Signing key mismatch");
const folder = join(output, theme);
const latest = join(folder, "latest.json");
const revision = existsSync(latest) ? JSON.parse(readFileSync(latest, "utf8")).revision + 1 : 1;
const backgrounds = {};
const details = {};
const links = [];
const artwork =
  theme === "elysium"
    ? elysiumBackgrounds
    : theme === "death-stranding"
      ? { ...strandingAssets, ...strandingDetails }
      : Object.fromEntries(
          nightreignPortraits.map((id) => [
            id,
            { name: id[0].toUpperCase() + id.slice(1), file: `themes/nightreign/${id}.webp` },
          ]),
        );
for (const [id, { file, ...style }] of Object.entries(artwork)) {
  const source = join(theme === "death-stranding" ? assets : "public", file);
  // Git stores the license as LF text even when the Windows checkout uses CRLF.
  const data = file.endsWith(".txt")
    ? Buffer.from(readFileSync(source, "utf8").replace(/\r\n/g, "\n"))
    : readFileSync(source);
  const sha256 = createHash("sha256").update(data).digest("hex");
  const name = basename(file);
  const path = `images/${sha256}/${name}`;
  mkdirSync(join(folder, "images", sha256), { recursive: true });
  writeFileSync(join(folder, path), data);
  const collection =
    theme === "death-stranding" && Object.hasOwn(strandingDetails, id) ? details : backgrounds;
  collection[id] = { ...style, file: name, sha256, bytes: data.length };
  const size =
    data.length < 104858
      ? `${Math.ceil(data.length / 1024)} KiB`
      : `${(data.length / 1048576).toFixed(1)} MiB`;
  links.push(`- [${style.name}](${theme}/${path}) · ${size}`);
}
const pack = {
  theme,
  format: 1,
  revision,
  notes: notes.trim(),
  backgrounds,
  ...(theme === "death-stranding" && { details }),
};
const signature = sign(
  null,
  Buffer.from("Lllllvlv/theme/v1\n" + JSON.stringify(pack)),
  key,
).toString("base64");
writeFileSync(latest, JSON.stringify({ ...pack, signature }, null, 2) + "\n");
const title = visualThemes[theme].name;
const readme = join(output, "README.md");
const previous = existsSync(readme) ? readFileSync(readme, "utf8") : "";
const section = [
  "## " + title,
  "",
  `主题版本 T${revision} · ${pack.notes}`,
  "",
  theme === "death-stranding"
    ? [
        "雪坡、空厅和冥滩为玩家原始截图。路标、避雨与连接分别来自 [Aosan](https://x.com/AOSANN123/status/1896515437762114021)、[おしゃお](https://x.com/xiaoxiaoda/status/1899488849853558822) 和 [Julie.J](https://x.com/juliejey_/status/1753430687343067546) 的游戏摄影。",
        "四幅角色画来自 [Seren Sonlu](https://deathstrandingpc.505games.com/en/fan-art/page/4/)，雾景来自 [Lucas Milner](https://deathstrandingpc.505games.com/en/fan-art/page/3/)。游戏和作品的权利归各自权利人所有。",
        "五张原图均保留。七处局部细节由 GPT 云端修复，单独分发。人物和装备的细节可能与原图略有差异。",
        "Lllllvlv Strands 由 Noto Sans SC 改制，以 SIL Open Font License 1.1 发布，许可文本随包分发。",
      ].join("\n\n")
    : theme === "nightreign"
      ? "插画来自 [GHONZ](https://x.com/ghonz_art) 的 [Exalted Remembrance 系列](https://ghonz.artstation.com/)。插画版权归 GHONZ 所有，游戏及角色权利归各自权利人所有。仅限非商业使用。"
      : "以下为 3840 × 2160 PNG 原图。",
  "",
  ...links,
  "",
  `[主题清单](${theme}/latest.json) · [开发说明](https://github.com/gok2023/Lllllvlv/blob/main/docs/${theme === "elysium" ? "elysium" : "themes"}.md)`,
].join("\n");
const sections = previous
  .replace(/^# Lllllvlv · Elysium/, "## Elysium")
  .replace(/\n画作版权归各自权利人所有，应用的 Apache-2.0 许可不适用于这些画作。\s*$/, "")
  .split(/(?=^## )/m)
  .filter((s) => s.startsWith("## ") && !s.startsWith("## " + title))
  .map((s) => s.trim());
writeFileSync(
  readme,
  [
    "# Lllllvlv · 主题更新",
    "在「设置 → 关于 → 主题更新」中获取。画作版权归各自权利人所有，应用的 Apache-2.0 许可不适用于这些画作。",
    section,
    ...sections,
  ].join("\n\n") + "\n",
);
console.log(`${title} T${revision}: ${links.length} assets`);
