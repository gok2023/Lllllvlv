import { createHash, verify } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { net } from "electron";
import { pem } from "../hotfix-key.json";
import { elysiumBackgrounds, type BackgroundPreset } from "../../src/shared/visual-themes";
import type { ThemeUpdateState } from "../../src/shared/types";

const origin = "https://raw.githubusercontent.com/gok2023/Lllllvlv/themes/elysium";
interface Pack {
  theme: string;
  format: number;
  revision: number;
  notes: string;
  backgrounds: Record<string, BackgroundPreset & { sha256: string; bytes: number }>;
  signature: string;
}

function parse(text: string): Pack {
  const data: Pack = JSON.parse(text);
  const { signature, ...pack } = data;
  if (
    pack.theme !== "elysium" ||
    pack.format !== 1 ||
    !verify(
      null,
      Buffer.from("Lllllvlv/theme/v1\n" + JSON.stringify(pack)),
      pem,
      Buffer.from(signature, "base64"),
    )
  )
    throw new Error("Invalid Elysium manifest");
  for (const id of Object.keys(elysiumBackgrounds)) {
    if (!/^[a-f0-9]{64}$/.test(pack.backgrounds[id]?.sha256))
      throw new Error("Missing Elysium artwork");
  }
  return data;
}

async function fetchAsset(path: string) {
  const response = await net.fetch(origin + "/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error("Elysium HTTP " + response.status);
  return response;
}

export class ElysiumUpdates {
  readonly state: ThemeUpdateState = { status: "idle" };
  private readonly manifest: string;
  private next?: Pack;
  private active?: Pack;

  constructor(
    private readonly folder: string,
    private readonly publish: () => void,
  ) {
    this.manifest = join(folder, "installed.json");
    if (existsSync(this.manifest)) {
      try {
        const pack = parse(readFileSync(this.manifest, "utf8"));
        if (Object.values(pack.backgrounds).every((art) => existsSync(this.image(art.sha256))))
          this.activate(pack);
      } catch {
        /* Fall back to the bundled presets until the next download. */
      }
    }
  }

  private image(hash: string) {
    return join(this.folder, hash + ".png");
  }

  private activate(pack: Pack) {
    this.active = pack;
    const backgrounds = Object.fromEntries(
      Object.entries(pack.backgrounds).map(([id, art]) => [
        id,
        { ...art, file: "elysium-art://elysium/" + art.sha256 + ".png" },
      ]),
    );
    this.state.installed = { revision: pack.revision, notes: pack.notes, backgrounds };
  }

  serve(request: Request) {
    const url = new URL(request.url);
    const art = Object.values(this.active?.backgrounds ?? {}).find(
      (item) => url.pathname === "/" + item.sha256 + ".png",
    );
    if (url.host !== "elysium" || !art) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(this.image(art.sha256)).href);
  }

  private async missing(pack: Pack) {
    const files = [];
    for (const art of Object.values(pack.backgrounds)) {
      const path = this.image(art.sha256);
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
        this.next = undefined;
        this.state.available = undefined;
        this.state.status = "current";
      } else {
        const latest = parse(await (await fetchAsset("latest.json")).text());
        this.next = undefined;
        this.state.available = undefined;
        const current = this.active?.revision ?? 0;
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
      console.warn("Elysium update failed", error);
    }
    this.publish();
  }

  private async install(pack: Pack) {
    await mkdir(this.folder, { recursive: true });
    const files = await this.missing(pack);
    const total = files.reduce((sum, art) => sum + art.bytes, 0);
    this.state.available!.bytes = total;
    let received = 0;
    for (const art of files) {
      const path = this.image(art.sha256);
      const response = await fetchAsset(
        "images/" + art.sha256 + "/" + encodeURIComponent(art.file),
      );
      const chunks: Uint8Array[] = [];
      const reader = response.body!.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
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
