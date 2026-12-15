import { createHash, createPublicKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { elysiumBackgrounds, nightreignPortraits } from "../src/shared/visual-themes.ts";

const [output, notes, theme = "elysium"] = process.argv.slice(2);
if (!output || !notes?.trim() || !["elysium", "nightreign"].includes(theme))
  throw new Error('Usage: node scripts/theme.mjs <themes checkout> "notes" [elysium|nightreign]');
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync("artifacts/private/hotfix.pem");
const { pem } = JSON.parse(readFileSync("electron/hotfix-key.json", "utf8"));
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("Signing key mismatch");
const folder = join(output, theme);
const latest = join(folder, "latest.json");
const revision = existsSync(latest) ? JSON.parse(readFileSync(latest, "utf8")).revision + 1 : 1;
const backgrounds = {};
const links = [];
const artwork =
  theme === "elysium"
    ? elysiumBackgrounds
    : Object.fromEntries(
        nightreignPortraits.map((id) => [
          id,
          { name: id[0].toUpperCase() + id.slice(1), file: `themes/nightreign/${id}.webp` },
        ]),
      );
for (const [id, { file, ...style }] of Object.entries(artwork)) {
  const data = readFileSync(join("public", file));
  const sha256 = createHash("sha256").update(data).digest("hex");
  const name = basename(file);
  const path = `images/${sha256}/${name}`;
  mkdirSync(join(folder, "images", sha256), { recursive: true });
  writeFileSync(join(folder, path), data);
  backgrounds[id] = { ...style, file: name, sha256, bytes: data.length };
  links.push(`- [${style.name}](${theme}/${path}) · ${(data.length / 1048576).toFixed(1)} MiB`);
}
const pack = { theme, format: 1, revision, notes: notes.trim(), backgrounds };
const signature = sign(
  null,
  Buffer.from("Lllllvlv/theme/v1\n" + JSON.stringify(pack)),
  key,
).toString("base64");
writeFileSync(latest, JSON.stringify({ ...pack, signature }, null, 2) + "\n");
const title = theme === "elysium" ? "Elysium" : "Nightreign";
const readme = join(output, "README.md");
const previous = existsSync(readme) ? readFileSync(readme, "utf8") : "";
const section = [
  "## " + title,
  "",
  `主题版本 T${revision} · ${pack.notes}`,
  "",
  theme === "nightreign"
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
console.log(`${title} T${revision}: ${links.length} images`);
