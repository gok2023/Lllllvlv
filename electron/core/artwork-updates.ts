import { createHash, verify } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { net } from "electron";
import { pem } from "../hotfix-key.json";
import {
  elysiumBackgrounds,
  nightreignPortraits,
  strandingAssets,
  strandingDetails,
  type BackgroundPreset,
} from "../../src/shared/visual-themes";
import type { DownloadableTheme, ThemeUpdateState } from "../../src/shared/types";

const origin = "https://raw.githubusercontent.com/gok2023/Lllllvlv/themes";
type Art<T extends DownloadableTheme> = T extends "elysium"
  ? BackgroundPreset
  : { file: string; name: string };
interface Pack<T extends DownloadableTheme> {
  theme: string;
  format: number;
  revision: number;
  notes: string;
  backgrounds: Record<string, Art<T> & { sha256: string; bytes: number }>;
  details?: Pack<T>["backgrounds"];
  signature: string;
}

function parse<T extends DownloadableTheme>(theme: T, text: string): Pack<T> {
  const data: Pack<T> = JSON.parse(text);
  const { signature, ...pack } = data;
  if (
    pack.theme !== theme ||
    pack.format !== 1 ||
    !Number.isSafeInteger(pack.revision) ||
    pack.revision < 1 ||
    !verify(
      null,
      Buffer.from("Lllllvlv/theme/v1\n" + JSON.stringify(pack)),
      pem,
      Buffer.from(signature, "base64"),
    )
  )
    throw new Error("Invalid theme manifest");
  const ids =
    theme === "elysium"
      ? Object.keys(elysiumBackgrounds)
      : theme === "nightreign"
        ? nightreignPortraits
        : Object.keys(strandingAssets);
  function validate(
    collection: Pack<T>["backgrounds"],
    keys: readonly string[],
    expected?: Record<string, { file: string }>,
  ) {
    if (Object.keys(collection).length !== keys.length) throw new Error("Unexpected artwork count");
    for (const id of keys) {
      const art = collection[id];
      if (
        !art ||
        !/^[a-f0-9]{64}$/.test(art.sha256) ||
        !Number.isSafeInteger(art.bytes) ||
        art.bytes < 1
      )
        throw new Error("Invalid artwork");
      if (expected && art.file !== expected[id].file) throw new Error("Unexpected theme asset");
    }
  }
  validate(pack.backgrounds, ids, theme === "death-stranding" ? strandingAssets : undefined);
  if (theme === "death-stranding" && pack.revision >= 2) {
    if (!pack.details) throw new Error("Missing scene details");
    validate(pack.details, Object.keys(strandingDetails), strandingDetails);
  } else if (pack.details !== undefined) {
    throw new Error("Unexpected scene details");
  }
  return data;
}

async function fetchAsset(theme: DownloadableTheme, path: string) {
  const response = await net.fetch(origin + "/" + theme + "/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error(theme + " HTTP " + response.status);
  return response;
}

export class ArtworkUpdates<T extends DownloadableTheme> {
  readonly state: ThemeUpdateState<Art<T>> = { status: "idle" };
  private readonly manifest: string;
  private next?: Pack<T>;
  private active?: Pack<T>["backgrounds"];

  private readonly folder: string;
  constructor(
    private readonly theme: T,
    root: string,
    private readonly publish: () => void,
  ) {
    this.folder = join(root, theme);
    this.manifest = join(this.folder, "installed.json");
    if (existsSync(this.manifest)) {
      try {
        const pack = parse(theme, readFileSync(this.manifest, "utf8"));
        if (
          Object.values(pack.backgrounds).every((art) =>
            existsSync(join(this.folder, this.filename(art))),
          )
        )
          this.activate(pack);
      } catch {
        /* Fall back to the bundled presets until the next download. */
      }
    }
  }

  private filename(art: { sha256: string; file: string }) {
    const ext =
      this.theme === "elysium" ? ".png" : this.theme === "nightreign" ? ".webp" : extname(art.file);
    return art.sha256 + ext;
  }

  private activate(pack: Pack<T>) {
    // P6 saves the signed T2 manifest but only downloads the base images.
    // Keep those usable offline until the next check can fetch missing details.
    this.active = { ...pack.backgrounds };
    for (const [id, art] of Object.entries(pack.details ?? {})) {
      if (existsSync(join(this.folder, this.filename(art)))) this.active[id] = art;
    }
    const backgrounds = Object.fromEntries(
      Object.entries(this.active).map(([id, art]) => [
        id,
        { ...art, file: "elysium-art://" + this.theme + "/" + this.filename(art) },
      ]),
    );
    this.state.installed = { revision: pack.revision, notes: pack.notes, backgrounds };
  }

  serve(request: Request) {
    const url = new URL(request.url);
    const art = Object.values(this.active ?? {}).find(
      (item) => url.pathname === "/" + this.filename(item),
    );
    if (url.host !== this.theme || !art) return new Response(null, { status: 404 });
    const path = join(this.folder, this.filename(art));
    if (this.theme === "death-stranding" && art.file === strandingAssets.strands.file)
      return readFile(path).then(
        (data) =>
          new Response(new Uint8Array(data), {
            headers: { "Content-Type": "font/woff2", "Access-Control-Allow-Origin": "*" },
          }),
      );
    return net.fetch(pathToFileURL(path).href);
  }

  private async missing(pack: Pack<T>) {
    const files = [];
    for (const art of Object.values({ ...pack.backgrounds, ...pack.details })) {
      const path = join(this.folder, this.filename(art));
      if (
        !existsSync(path) ||
        createHash("sha256")
          .update(await readFile(path))
          .digest("hex") !== art.sha256
      )
        files.push(art);
    }
    return files;
  }

  async run(action: "check" | "download") {
    if (["checking", "downloading"].includes(this.state.status)) return;
    const pack = action === "download" ? this.next : undefined;
    this.state.status = pack ? "downloading" : "checking";
    this.state.percent = 0;
    this.publish();
    try {
      if (pack) {
        await this.install(pack);
        this.activate(pack);
        this.state.percent = 100;
        this.next = undefined;
        this.state.available = undefined;
        this.state.status = "current";
      } else {
        const latest = parse(
          this.theme,
          await (await fetchAsset(this.theme, "latest.json")).text(),
        );
        this.next = undefined;
        this.state.available = undefined;
        const current = this.state.installed?.revision ?? 0;
        const files = await this.missing(latest);
        if (current > latest.revision || (current === latest.revision && !files.length)) {
          this.state.status = "current";
        } else {
          this.next = latest;
          const bytes = files.reduce((sum, art) => sum + art.bytes, 0);
          this.state.available = { revision: latest.revision, notes: latest.notes, bytes };
          this.state.status = "available";
        }
      }
    } catch (error) {
      this.state.status = "error";
      console.warn(this.theme + " update failed", error);
    }
    this.publish();
  }

  private async install(pack: Pack<T>) {
    await mkdir(this.folder, { recursive: true });
    const files = await this.missing(pack);
    const total = files.reduce((sum, art) => sum + art.bytes, 0);
    this.state.available!.bytes = total;
    let received = 0;
    for (const art of files) {
      const path = join(this.folder, this.filename(art));
      const response = await fetchAsset(
        this.theme,
        "images/" + art.sha256 + "/" + encodeURIComponent(art.file),
      );
      const chunks: Uint8Array[] = [];
      const reader = response.body!.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (received + value.length > total) throw new Error("Unexpected theme size");
        chunks.push(value);
        received += value.length;
        const percent = Math.min(99, Math.floor((received * 100) / Math.max(total, 1)));
        if (this.state.percent !== percent) {
          this.state.percent = percent;
          this.publish();
        }
      }
      const data = Buffer.concat(chunks);
      if (
        data.length !== art.bytes ||
        createHash("sha256").update(data).digest("hex") !== art.sha256
      )
        throw new Error("Artwork mismatch: " + art.file);
      await writeFile(path + ".tmp", data);
      await rename(path + ".tmp", path);
    }
    await writeFile(this.manifest + ".tmp", JSON.stringify(pack));
    await rename(this.manifest + ".tmp", this.manifest);
  }
}
