import { createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const publicFile = "electron/hotfix-key.json";
const privateFile = "artifacts/private/hotfix.pem";
const [output, notes, restore] = process.argv.slice(2);
if (output === "keygen") {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  mkdirSync("artifacts/private", { recursive: true });
  writeFileSync(privateFile, privateKey.export({ type: "pkcs8", format: "pem" }), {
    mode: 0o600,
    flag: "wx",
  });
  const pem = publicKey.export({ type: "spki", format: "pem" });
  writeFileSync(publicFile, JSON.stringify({ pem }, null, 2) + "\n", { flag: "wx" });
  process.exit(0);
}

if (!output || !notes?.trim())
  throw new Error('Usage: pnpm hotfix <output> "release notes" [P<number>]');
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const folder = join(output, "v" + version);
mkdirSync(folder, { recursive: true });
const revision =
  1 +
  Math.max(0, ...readdirSync(folder).map((name) => Number(/^P(\d+)\.bin$/.exec(name)?.[1] ?? 0)));
const { pem } = JSON.parse(readFileSync(publicFile, "utf8"));
function archive(number) {
  const packet = readFileSync(join(folder, `P${number}.bin`));
  const body = packet.subarray(64);
  if (!verify(null, body, pem, packet.subarray(0, 64)))
    throw new Error("Invalid archived signature");
  const pkg = JSON.parse(gunzipSync(body));
  if (pkg.version !== version || pkg.revision !== number)
    throw new Error("Unexpected patch version");
  return pkg;
}
const historyFile = "dist/patch-history.json";
const previous = revision > 1 ? archive(revision - 1) : undefined;
const history = previous?.files[historyFile]
  ? JSON.parse(previous.files[historyFile])
  : previous
    ? [{ revision: previous.revision, notes: previous.notes }]
    : [];
if (restore && !/^P[1-9]\d*$/.test(restore))
  throw new Error("Expected a recovery source such as P2");
const files = restore ? archive(Number(restore.slice(1))).files : {};
if (!restore) {
  for (const dir of ["dist", "dist-electron"]) {
    for (const name of readdirSync(dir, { recursive: true })) {
      const path = dir + "/" + name.replaceAll("\\", "/");
      if (
        dir === "dist"
          ? /\.(js|html|css)$/.test(path)
          : /\/(application|[\w-]*preload)\.cjs$/.test(path)
      ) {
        files[path] = readFileSync(path, "utf8");
      }
    }
  }
}
if (!files["dist/index.html"] || !files["dist-electron/application.cjs"])
  throw new Error("Run pnpm build first");
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync(privateFile, "utf8");
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("The signing key does not match the installed public key");
history.unshift({ revision, notes: notes.trim(), restore: restore || undefined });
files[historyFile] = JSON.stringify(history);
// Older loaders expose only the signed, human-readable notes field.
const summary = history.map((entry) => `P${entry.revision} · ${entry.notes}`).join("\n\n");
const body = gzipSync(JSON.stringify({ version, revision, notes: summary, files }));
const packet = Buffer.concat([sign(null, body, key), body]);
writeFileSync(join(folder, `P${revision}.bin`), packet, { flag: "wx" });
writeFileSync(
  join(folder, "latest.json"),
  JSON.stringify({ revision, bytes: packet.length, notes: summary }) + "\n",
);
console.log(`v${version} P${revision} · ${packet.length} bytes`);
