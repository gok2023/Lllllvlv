import { verify } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { pem } from "../hotfix-key.json";

interface Package {
  version: string;
  revision: number;
  notes: string;
  files: Record<string, string>;
}

interface History {
  current: number;
  previous: number;
  pending?: number;
  trying?: number;
  skipped: number;
}

export class Hotfix {
  private readonly folder: string;
  private readonly historyFile: string;
  private history: History = { current: 0, previous: 0, skipped: 0 };
  revision = 0;
  recovered = false;

  constructor(
    root: string,
    readonly version: string,
  ) {
    this.folder = join(root, "updates", "v" + version);
    this.historyFile = join(this.folder, "state.json");
  }

  private save() {
    writeFileSync(this.historyFile + ".tmp", JSON.stringify(this.history));
    renameSync(this.historyFile + ".tmp", this.historyFile);
  }

  private unpack(data: Buffer, revision: number): Package {
    const body = data.subarray(64);
    if (!verify(null, body, pem, data.subarray(0, 64))) throw new Error("Invalid hotfix signature");
    const pkg: Package = JSON.parse(gunzipSync(body).toString("utf8"));
    if (pkg.version !== this.version || pkg.revision !== revision)
      throw new Error("Hotfix version mismatch");
    return pkg;
  }

  private copyAssets(source: string, destination: string) {
    mkdirSync(destination, { recursive: true });
    for (const item of readdirSync(source, { withFileTypes: true })) {
      const from = join(source, item.name);
      const to = join(destination, item.name);
      if (item.isDirectory()) this.copyAssets(from, to);
      else if (!/\.(js|html|css)$/.test(item.name) && !existsSync(to)) copyFileSync(from, to);
    }
  }

  // Reuse the installed artwork and fonts. Only signed code is refreshed on startup.
  private prepare(appPath: string, revision: number) {
    const data = readFileSync(join(this.folder, `P${revision}.bin`));
    const pkg = this.unpack(data, revision);
    this.copyAssets(join(appPath, "dist"), join(this.folder, "dist"));
    for (const [name, content] of Object.entries(pkg.files)) {
      const path = join(this.folder, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
    }
  }

  boot(appPath: string) {
    if (!existsSync(this.historyFile)) return appPath;
    try {
      this.history = JSON.parse(readFileSync(this.historyFile, "utf8"));
      const h = this.history;
      // A new patch must reach the main window before it replaces the last good version.
      if (h.trying) {
        h.skipped = h.trying;
        delete h.trying;
        this.recovered = true;
        this.save();
      }
      if (h.pending) {
        h.trying = h.pending;
        delete h.pending;
        this.save();
      }
      this.revision = h.trying ?? h.current;
      if (!this.revision) return appPath;
      this.prepare(appPath, this.revision);
      return this.folder;
    } catch (error) {
      console.error("Cannot load hotfix", error);
      this.recovered = true;
      this.revision = 0;
      return appPath;
    }
  }

  ready() {
    const h = this.history;
    if (!this.revision || !h.trying) return;
    h.previous = h.current;
    h.current = this.revision;
    delete h.trying;
    this.save();
  }

  rollback() {
    const h = this.history;
    h.skipped = Math.max(h.skipped, h.current, h.pending ?? 0);
    h.current = h.previous;
    h.previous = 0;
    delete h.pending;
    this.save();
  }

  async download(
    fetchFile: (url: string) => Promise<Response>,
    progress: (version: string, percent: number) => void,
  ) {
    const base = `https://raw.githubusercontent.com/gok2023/Lllllvlv/hotfix/v${this.version}`;
    const manifest = await fetchFile(base + "/latest.json");
    if (manifest.status === 404) return;
    if (!manifest.ok) throw new Error(`Hotfix manifest HTTP ${manifest.status}`);
    const { revision } = await manifest.json();
    if (
      !Number.isSafeInteger(revision) ||
      revision <= Math.max(this.revision, this.history.skipped)
    )
      return;
    const version = `${this.version} · P${revision}`;
    progress(version, 0);
    const response = await fetchFile(`${base}/P${revision}.bin`);
    if (!response.ok) throw new Error(`Hotfix HTTP ${response.status}`);
    const size = Number(response.headers.get("content-length"));
    const reader = response.body!.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (size) progress(version, Math.min(99, Math.round((received * 100) / size)));
    }
    const data = Buffer.concat(chunks);
    const { notes } = this.unpack(data, revision);
    mkdirSync(this.folder, { recursive: true });
    writeFileSync(join(this.folder, `P${revision}.bin`), data);
    this.history.pending = revision;
    this.save();
    return { version, notes, bytes: data.length };
  }
}
