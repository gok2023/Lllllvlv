import { createHash, createPublicKey, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { elysiumBackgrounds } from "../src/shared/visual-themes.ts";

const [output, notes] = process.argv.slice(2);
if (!output || !notes?.trim())
  throw new Error('Usage: node scripts/elysium.mjs <themes checkout> "notes"');
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync("artifacts/private/hotfix.pem");
const { pem } = JSON.parse(readFileSync("electron/hotfix-key.json", "utf8"));
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("Signing key mismatch");
const folder = join(output, "elysium");
const latest = join(folder, "latest.json");
const revision = existsSync(latest) ? JSON.parse(readFileSync(latest, "utf8")).revision + 1 : 1;
const backgrounds = {};
const links = [];
for (const [id, { file, ...style }] of Object.entries(elysiumBackgrounds)) {
  const data = readFileSync(join("public", file));
  const sha256 = createHash("sha256").update(data).digest("hex");
  const name = basename(file);
  const path = `images/${sha256}/${name}`;
  mkdirSync(join(folder, "images", sha256), { recursive: true });
  writeFileSync(join(folder, path), data);
  backgrounds[id] = { ...style, file: name, sha256, bytes: data.length };
  links.push(`- [${style.name}](elysium/${path}) · ${(data.length / 1048576).toFixed(1)} MiB`);
}
const pack = { theme: "elysium", format: 1, revision, notes: notes.trim(), backgrounds };
const signature = sign(
  null,
  Buffer.from("Lllllvlv/theme/v1\n" + JSON.stringify(pack)),
  key,
).toString("base64");
writeFileSync(latest, JSON.stringify({ ...pack, signature }, null, 2) + "\n");
writeFileSync(
  join(output, "README.md"),
  [
    "# Lllllvlv · Elysium",
    "",
    `主题版本 T${revision} · ${pack.notes}`,
    "",
    "在 Windows 安装版的「设置 → 关于 → 主题更新」中获取。以下为 3840 × 2160 PNG 原图。",
    "",
    ...links,
    "",
    "[主题清单](elysium/latest.json) · [开发说明](https://github.com/gok2023/Lllllvlv/blob/main/docs/elysium.md)",
    "",
    "画作版权归各自权利人所有，应用的 Apache-2.0 许可不适用于这些画作。",
    "",
  ].join("\n"),
);
console.log(`Elysium T${revision}: ${links.length} PNG`);
