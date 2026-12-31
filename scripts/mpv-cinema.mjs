// Build an independent, signed recipe. No local player binaries, model engines,
// credentials, cache or screenshots ever enter the public channel.
import { execFileSync } from "node:child_process";
import { createHash, createPublicKey, sign, verify } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const [repository, dependencies, output, notes] = process.argv.slice(2);
if (!repository || !dependencies || !output || !notes?.trim() || notes.trim().length > 1200)
  throw new Error(
    'Usage: node scripts/mpv-cinema.mjs <mpv-cinema> <download cache> <updates checkout> "notes"',
  );
const git = (...args) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8" });
const source = git("rev-parse", "HEAD").trim();
if (!/^[0-9a-f]{40}$/.test(source) || git("status", "--porcelain").trim())
  throw new Error("Publish a clean mpv-cinema commit");
const read = (file) => git("show", source + ":" + file);
const { pem } = JSON.parse(readFileSync("electron/hotfix-key.json", "utf8"));
const message = (pack) => Buffer.from("Lllllvlv/mpv-cinema/win32-x64/v1\n" + JSON.stringify(pack));
const folder = join(output, "win32-x64");
const latest = join(folder, "latest.json");
let revision = 1;
let verified;
if (existsSync(latest)) {
  const { signature, ...previous } = JSON.parse(readFileSync(latest, "utf8"));
  if (!verify(null, message(previous), pem, Buffer.from(signature, "base64")))
    throw new Error("Previous manifest is not signed by this publisher");
  if (
    readFileSync(join(folder, "M" + previous.revision + ".json"), "utf8") !==
    readFileSync(latest, "utf8")
  )
    throw new Error("Latest revision must match its archive");
  verified = previous;
  revision = previous.revision + 1;
}
const files = {};
for (const path of git("ls-tree", "-r", "--name-only", source, "--", "portable_config")
  .trim()
  .split("\n")) {
  if (
    !/^portable_config\/(?:(?:mpv|input)\.conf|script-opts\/(?:uosc|thumbfast)\.conf|scripts\/cinema\.lua|cinema\/[\w-]+\.(?:vpy|lua|glsl))$/.test(
      path,
    )
  )
    throw new Error("Unexpected file in portable_config: " + path);
  files[path] = read(path);
}
const sources = [
  ...JSON.parse(read("tools/sources.json")),
  {
    type: "extractor",
    url: "https://github.com/ip7z/7zip/releases/download/26.06/7zr.exe",
    sha256: "e80db2dad715a6c5adabe292d31ed54e11f4e9b99ca349827b50573b175891bc",
  },
  {
    type: "extra",
    url: "https://github.com/ip7z/7zip/releases/download/26.06/7z2606-extra.7z",
    sha256: "396c180f12d2247c24b0b1fcd482c6fc2a2700f61211ffede1061dd971f5e104",
  },
];
async function digest(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
const reuse = process.argv[6] === "--reuse-verified-assets";
if (reuse) {
  if (
    !verified ||
    !/^[a-f0-9]{40}$/.test(verified.source) ||
    git("diff", "--name-only", verified.source, source, "--", "tools").trim() ||
    verified.assets.length !== sources.length ||
    !sources.every(({ url, sha256, type }, i) => {
      const asset = verified.assets[i];
      return url === asset.url && sha256 === asset.sha256 && type === asset.type;
    })
  )
    throw new Error("Reuse requires unchanged tools and identical signed sources");
}
const assets = reuse ? verified.assets : [];
if (!reuse) {
  const names = new Set();
  mkdirSync(dependencies, { recursive: true });
  for (const { type, url, sha256 } of sources) {
    const parsed = new URL(url);
    const name = basename(parsed.pathname);
    if (
      ![
        "https://github.com",
        "https://raw.githubusercontent.com",
        "https://www.python.org",
      ].includes(parsed.origin) ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(name) ||
      names.has(name.toLowerCase())
    )
      throw new Error("Unexpected asset URL or duplicate filename");
    names.add(name.toLowerCase());
    const path = resolve(dependencies, name);
    if (!existsSync(path)) {
      const temporary = mkdtempSync(join(resolve(dependencies), "fetch-"));
      try {
        const part = join(temporary, name);
        execFileSync(
          "curl.exe",
          [
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--proto",
            "=https",
            "--proto-redir",
            "=https",
            "--connect-timeout",
            "20",
            "--retry",
            "2",
            "--output",
            part,
            url,
          ],
          { windowsHide: true },
        );
        if ((await digest(part)) !== sha256) throw new Error("Download hash mismatch: " + name);
        renameSync(part, path);
      } finally {
        rmSync(temporary, { recursive: true, force: true });
      }
    } else if ((await digest(path)) !== sha256) throw new Error("Source hash mismatch: " + name);
    assets.push({ type, url, sha256, bytes: statSync(path).size, outputs: [] });
  }
  const scratch = mkdtempSync(join(tmpdir(), "cinema-package-"));
  try {
    const archive = (asset) => resolve(dependencies, basename(new URL(asset.url).pathname));
    const byType = (type) => assets.find((a) => a.type === type);
    const unpack = (exe, asset, to, items) =>
      execFileSync(exe, ["x", archive(asset), "-y", "-o" + to, ...items], { windowsHide: true });
    unpack(archive(byType("extractor")), byType("extra"), scratch, ["x64\\7za.exe"]);
    const seven = join(scratch, "x64", "7za.exe");
    const anime = Array.from(
      read("tools/install.ps1").matchAll(/'(Anime4K_[\w.-]+\.glsl)'/g),
      (m) => m[1],
    );
    if (!anime.length) throw new Error("Missing Anime4K file selection");
    for (const asset of assets) {
      const { type, sha256 } = asset;
      if (type === "shader" || type === "preview") {
        const path =
          type === "preview"
            ? "portable_config/scripts/thumbfast.lua"
            : "portable_config/shaders/" + basename(archive(asset));
        asset.outputs.push({ path, sha256 });
        continue;
      }
      const entries = {
        core: ["mpv.exe", "mpv.com", "d3dcompiler_43.dll", "mpv\\fonts.conf"],
        ui: ["fonts\\*", "scripts\\uosc\\*", "-xr!ziggy-linux", "-xr!ziggy-darwin"],
        anime,
      }[type];
      if (!entries) continue;
      const dir = join(scratch, type);
      unpack(seven, asset, dir, entries);
      const prefix =
        type === "core" ? "" : type === "ui" ? "portable_config/" : "portable_config/shaders/";
      for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
        if (!item.isFile()) continue;
        const filename = join(item.parentPath, item.name);
        const entry = filename.slice(dir.length + 1).replaceAll("\\", "/");
        asset.outputs.push({ path: prefix + entry, entry, sha256: await digest(filename) });
      }
      asset.outputs.sort((a, b) => a.path.localeCompare(b.path, "en"));
      if (type !== "ui" && asset.outputs.length !== entries.length)
        throw new Error("Incomplete " + type);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
const pack = {
  format: 1,
  product: "mpv-cinema",
  platform: "win32-x64",
  revision,
  source,
  notes: notes.trim(),
  files,
  assets,
};
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync("artifacts/private/hotfix.pem");
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("Signing key mismatch");
const signature = sign(null, message(pack), key).toString("base64");
const data = JSON.stringify({ ...pack, signature }, null, 2) + "\n";
if (Buffer.byteLength(data) > 1024 * 1024) throw new Error("Manifest exceeds client limit");
mkdirSync(folder, { recursive: true });
const version = join(folder, "M" + revision + ".json");
writeFileSync(version, data, { flag: "wx" });
writeFileSync(latest + ".tmp", data);
renameSync(latest + ".tmp", latest);
console.log(
  "mpv Cinema M%d · %s · %d files · %d bytes",
  revision,
  source,
  Object.keys(files).length + assets.flatMap((a) => a.outputs).length,
  Buffer.byteLength(data),
);
