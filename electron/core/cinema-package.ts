import { createHash, verify } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, open, rename, unlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { z } from "zod";
import type { CinemaIssue } from "../../src/shared/mpv-cinema";
import { pem } from "../hotfix-key.json";

export const cinemaFeed =
  "https://raw.githubusercontent.com/gok2023/mpv-cinema/updates/win32-x64/latest.json";
export type Download = (url: string, init: RequestInit) => Promise<Response>;
export class CinemaError extends Error {
  constructor(readonly issue: CinemaIssue) {
    super(issue);
  }
}

export const digest = z.string().regex(/^[a-f0-9]{64}$/);
const components = [
  "core",
  "ui",
  "preview",
  "shader",
  "anime",
  "ai-python",
  "ai-vs",
  "ai-trt",
  "ai-part",
  "ai-rife",
  "ai-span",
  "extractor",
  "extra",
] as const;
const component = z.enum(components);
export const member = z
  .string()
  .max(200)
  .refine((value) =>
    value
      .split("/")
      .every(
        (part) =>
          /^[a-z0-9_-][a-z0-9_.-]*$/i.test(part) &&
          !part.endsWith(".") &&
          !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part),
      ),
  );
const schema = z.strictObject({
  format: z.literal(1),
  product: z.literal("mpv-cinema"),
  platform: z.literal("win32-x64"),
  revision: z.number().int().positive(),
  source: z.string().regex(/^[a-f0-9]{40}$/),
  notes: z.string().max(1200),
  files: z.record(member, z.string()),
  assets: z
    .array(
      z.strictObject({
        type: component,
        url: z.string().max(512),
        sha256: digest,
        bytes: z
          .number()
          .int()
          .positive()
          .max(4 * 1024 ** 3),
        outputs: z
          .array(z.strictObject({ path: member, entry: member.optional(), sha256: digest }))
          .max(250),
      }),
    )
    .max(64),
  signature: z.string().length(88),
});
export type CinemaPackage = z.infer<typeof schema>;
export type Component = z.infer<typeof component>;
export type Asset = CinemaPackage["assets"][number];
export const isAI = (a: Asset) => a.type.startsWith("ai-");
export const isTool = (a: Asset) => a.type === "extractor" || a.type === "extra";
export const filename = (a: Asset) => basename(new URL(a.url).pathname);
export const aiIdentity = (pack: CinemaPackage) =>
  pack.assets
    .filter(isAI)
    .map((a) => a.type + ":" + a.sha256)
    .sort()
    .join(",");
export const bytesOf = (assets: Asset[]) => assets.reduce((sum, a) => sum + a.bytes, 0);
export const baseInventory = (pack: CinemaPackage): Record<string, string> =>
  Object.fromEntries([
    ...Object.entries(pack.files).map(([path, text]) => [
      path,
      createHash("sha256").update(text).digest("hex"),
    ]),
    ...pack.assets.flatMap((a) => a.outputs.map((output) => [output.path, output.sha256])),
  ]);

export function signedPackage(input: unknown): CinemaPackage {
  try {
    // Verify the original JSON field order. Parsing into a schema may rearrange fields.
    const { signature, ...body } = input as CinemaPackage;
    if (
      !verify(
        null,
        Buffer.from("Lllllvlv/mpv-cinema/win32-x64/v1\n" + JSON.stringify(body)),
        pem,
        Buffer.from(signature, "base64"),
      )
    )
      throw new CinemaError("integrity");
    const pack = schema.parse(input);
    const names = new Set<string>(),
      paths = new Set<string>();
    function unique(set: Set<string>, path: string) {
      if (set.has(path.toLowerCase())) throw new CinemaError("integrity");
      set.add(path.toLowerCase());
    }
    for (const path of Object.keys(pack.files)) {
      if (!path.startsWith("portable_config/") || path.startsWith("portable_config/runtime-ai/"))
        throw new CinemaError("integrity");
      unique(paths, path);
    }
    for (const type of components) {
      const count = pack.assets.filter((a) => a.type === type).length;
      if (!count || (type !== "shader" && count !== 1)) throw new CinemaError("integrity");
    }
    for (const a of pack.assets) {
      const url = new URL(a.url);
      if (
        ![
          "https://github.com",
          "https://raw.githubusercontent.com",
          "https://www.python.org",
        ].includes(url.origin) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new CinemaError("integrity");
      unique(names, member.parse(filename(a)));
      const direct = a.type === "shader" || a.type === "preview";
      if (
        !a.outputs.length !== (isTool(a) || isAI(a)) ||
        (direct && (a.outputs.length !== 1 || a.outputs[0].sha256 !== a.sha256))
      )
        throw new CinemaError("integrity");
      for (const out of a.outputs) {
        if (
          direct === Boolean(out.entry) ||
          out.path.startsWith("portable_config/runtime-ai/") ||
          !(
            out.path.startsWith("portable_config/") ||
            ["mpv.exe", "mpv.com", "mpv/fonts.conf", "d3dcompiler_43.dll"].includes(out.path)
          )
        )
          throw new CinemaError("integrity");
        unique(paths, out.path);
      }
    }
    for (const p of [
      "mpv.exe",
      "mpv.com",
      "portable_config/mpv.conf",
      "portable_config/scripts/cinema.lua",
    ])
      if (!paths.has(p)) throw new CinemaError("integrity");
    return input as CinemaPackage;
  } catch {
    throw new CinemaError("integrity");
  }
}

export async function info(path: string) {
  try {
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) throw new CinemaError("access");
    return stat;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
}

// Inspect every parent between our fixed root and a member, including junctions.
export async function directory(parent: string, child: string, create = true) {
  const path = join(parent, child);
  if (create)
    await mkdir(path).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });
  const stat = await info(path);
  if (stat && !stat.isDirectory()) throw new CinemaError("access");
  return Boolean(stat);
}
export async function safeFile(root: string, path: string, create = false) {
  let parent = root;
  for (const token of path.split("/").slice(0, -1)) {
    if (!(await directory(parent, token, create))) return false;
    parent = join(parent, token);
  }
  const stat = await info(join(root, path));
  if (stat && !stat.isFile()) throw new CinemaError("access");
  return Boolean(stat);
}

export async function hashFile(path: string, signal?: AbortSignal) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path, { signal, highWaterMark: 1024 * 1024 }))
    hash.update(chunk);
  return hash.digest("hex");
}

async function receive(
  download: Download,
  url: string,
  limit: number,
  signal: AbortSignal,
  write: (data: Uint8Array) => Promise<void>,
) {
  const timeout = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const reset = () => {
    clearTimeout(timer);
    timer = setTimeout(() => timeout.abort(), 45000);
  };
  reset();
  try {
    const response = await download(url, {
      signal: AbortSignal.any([signal, timeout.signal]),
      cache: "no-store",
      credentials: "omit",
    });
    if (!response.ok || !response.body || (response.url && !response.url.startsWith("https://")))
      throw new CinemaError("network");
    const reader = response.body.getReader();
    let bytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reset();
        bytes += value.byteLength;
        if (bytes > limit) throw new CinemaError("integrity");
        await write(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return bytes;
  } catch (error) {
    if (error instanceof CinemaError || (error as NodeJS.ErrnoException).code === "ENOSPC")
      throw error;
    throw new CinemaError("network");
  } finally {
    clearTimeout(timer!);
  }
}

export async function fetchPackage(download: Download, signal: AbortSignal) {
  const data: Uint8Array[] = [];
  await receive(download, cinemaFeed, 1024 * 1024, signal, async (chunk) => {
    data.push(chunk);
  });
  try {
    return signedPackage(JSON.parse(Buffer.concat(data).toString("utf8")));
  } catch {
    throw new CinemaError("integrity");
  }
}

// Only complete verified downloads survive an interruption. No executable is
// launched out of a network stream or an unverified cache.
export async function fetchAssets(
  download: Download,
  cache: string,
  assets: Asset[],
  signal: AbortSignal,
  progress: (received: number) => void,
) {
  const archives = new Map<Component, string>();
  let completed = 0;
  for (const asset of assets) {
    signal.throwIfAborted();
    const name = filename(asset),
      path = join(cache, name);
    const stat = await info(path);
    if (stat && !stat.isFile()) throw new CinemaError("access");
    if (!stat || stat.size !== asset.bytes || (await hashFile(path, signal)) !== asset.sha256) {
      const hash = createHash("sha256");
      const part = join(dirname(path), asset.sha256 + ".part");
      const stale = await info(part);
      if (stale?.isFile()) await unlink(part);
      const file = await open(part, "wx");
      let bytes = 0;
      try {
        try {
          bytes = await receive(download, asset.url, asset.bytes, signal, async (chunk) => {
            await file.writeFile(chunk);
            hash.update(chunk);
            completed += chunk.byteLength;
            progress(completed);
          });
        } finally {
          await file.close();
        }
        if (bytes !== asset.bytes) throw new CinemaError("network");
        if (hash.digest("hex") !== asset.sha256) throw new CinemaError("integrity");
        await rename(part, path);
      } finally {
        await unlink(part).catch(() => {});
      }
    } else {
      completed += asset.bytes;
      progress(completed);
    }
    archives.set(asset.type, path);
  }
  return archives;
}
