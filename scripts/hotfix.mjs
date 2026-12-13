import { createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const publicFile = "electron/hotfix-key.json";
const privateFile = "artifacts/private/hotfix.pem";
const [output, notes] = process.argv.slice(2);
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

if (!output || !notes?.trim()) throw new Error('Usage: pnpm hotfix <output> "release notes"');
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const folder = join(output, "v" + version);
mkdirSync(folder, { recursive: true });
const revision =
  1 +
  Math.max(0, ...readdirSync(folder).map((name) => Number(/^P(\d+)\.bin$/.exec(name)?.[1] ?? 0)));
const files = {};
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
if (!files["dist/index.html"] || !files["dist-electron/application.cjs"])
  throw new Error("Run pnpm build first");
const key = process.env.HOTFIX_PRIVATE_KEY || readFileSync(privateFile, "utf8");
const { pem } = JSON.parse(readFileSync(publicFile, "utf8"));
if (createPublicKey(key).export({ type: "spki", format: "pem" }) !== pem)
  throw new Error("The signing key does not match the installed public key");
const body = gzipSync(JSON.stringify({ version, revision, notes: notes.trim(), files }));
const packet = Buffer.concat([sign(null, body, key), body]);
writeFileSync(join(folder, `P${revision}.bin`), packet, { flag: "wx" });
writeFileSync(join(folder, "latest.json"), JSON.stringify({ revision }) + "\n");
console.log(`v${version} P${revision} · ${packet.length} bytes`);
