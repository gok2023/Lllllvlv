import { execFile } from "node:child_process";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import {
  aiIdentity,
  baseInventory,
  CinemaError,
  filename,
  hashFile,
  info,
  isAI,
  isTool,
  member,
  safeFile,
  type CinemaPackage,
  type Component,
} from "./cinema-package";

const runtime = "portable_config/runtime-ai";
export type Inventory = Record<string, string>;
export interface Version {
  id: string;
  pack: CinemaPackage;
  ai?: Inventory;
}
export function inventory(version: Version): Inventory {
  return { ...baseInventory(version.pack), ...version.ai };
}

export async function inspect(root: string, version: Version, signal: AbortSignal) {
  const valid: Inventory = {};
  for (const [path, hash] of Object.entries(inventory(version))) {
    signal.throwIfAborted();
    if ((await safeFile(root, path)) && (await hashFile(join(root, path), signal)) === hash)
      valid[path] = hash;
  }
  return valid;
}
export function plan(
  pack: CinemaPackage,
  current: Version | undefined,
  valid: Inventory,
  withAI: boolean,
  rebuild = false,
) {
  const buildAI =
    withAI &&
    (rebuild ||
      !current?.ai ||
      aiIdentity(pack) !== aiIdentity(current.pack) ||
      Object.entries(current.ai).some(([path, hash]) => valid[path] !== hash));
  const needed = pack.assets.filter((asset) =>
    isAI(asset) ? buildAI : asset.outputs.some((out) => valid[out.path] !== out.sha256),
  );
  if (buildAI || needed.some((asset) => asset.outputs.some((out) => out.entry)))
    needed.push(...pack.assets.filter(isTool));
  return { pack, needed, buildAI, withAI, valid };
}

const execute = promisify(execFile);
async function run(
  exe: string,
  args: string[],
  signal: AbortSignal,
  issue: "ai" | "integrity" | "unsupported",
  timeout = 180000,
) {
  signal.throwIfAborted();
  try {
    await execute(exe, args, {
      cwd: dirname(exe),
      windowsHide: true,
      signal,
      timeout,
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch {
    throw new CinemaError(issue);
  }
}

async function compile(
  seven: string,
  archives: Map<Component, string>,
  work: string,
  target: string,
  signal: AbortSignal,
  model: (index: number) => void,
) {
  const root = join(target, runtime),
    rt = join(root, "runtime"),
    vs = join(root, "Lib", "site-packages");
  const trt = join(work, "vsmlrt-cuda"),
    models = join(work, "models");
  const unpack = (source: string, to: string, ...items: string[]) =>
    run(seven, ["x", source, "-y", "-o" + to, ...items], signal, "ai");
  await unpack(archives.get("ai-python")!, root);
  await unpack(archives.get("ai-vs")!, work, "wheel\\*.whl");
  const wheel = (await readdir(join(work, "wheel"))).find((name) =>
    /^vapoursynth-79-.*\.whl$/i.test(name),
  );
  if (!wheel) throw new CinemaError("ai");
  await unpack(join(work, "wheel", wheel), vs, "-tzip", "-xr!*.pdb", "-xr!plugins");
  await writeFile(join(root, "python314._pth"), "python314.zip\r\n.\r\nLib/site-packages\r\n");
  await unpack(
    archives.get("ai-trt")!,
    work,
    "vstrt.dll",
    "vsmlrt-cuda\\*.dll",
    "vsmlrt-cuda\\trtexec.exe",
    "models\\rife\\rife_v4.6.onnx",
  );
  await unpack(archives.get("ai-rife")!, models, "animejanai\\rife\\rife_v4.15_lite.onnx");
  const span =
    "mpv-upscale-2x_animejanai-v3.13.0\\animejanai\\onnx\\2x_AnimeJaNai_HD_V3.1_Performance_SPANF3_b5f48_unshuffle_fp16.onnx";
  await unpack(archives.get("ai-span")!, models, span);
  await mkdir(join(rt, "vsmlrt-cuda"), { recursive: true });
  await copyFile(join(work, "vstrt.dll"), join(rt, "vstrt.dll"));
  for (const dll of [
    "nvinfer_10.dll",
    "nvinfer_plugin_10.dll",
    "cudart64_13.dll",
    "vcruntime140.dll",
    "vcruntime140_1.dll",
    "msvcp140.dll",
  ]) {
    await copyFile(join(trt, dll), join(rt, "vsmlrt-cuda", dll));
  }
  const engines = [
    ["rife\\rife_v4.6.onnx", "rife-1920x1088", "1x11x1088x1920"],
    ["animejanai\\rife\\rife_v4.15_lite.onnx", "rife_v4.15_lite-1280x736", "1x11x736x1280"],
    [span, "performance-1280x720", "1x3x720x1280"],
  ];
  for (const [i, [file, name, shape]] of engines.entries()) {
    const engine = join(rt, name + ".engine");
    model(i + 1);
    await run(
      join(trt, "trtexec.exe"),
      [
        "--onnx=" + join(models, file),
        "--saveEngine=" + engine,
        "--shapes=input:" + shape,
        "--fp16",
        "--inputIOFormats=fp16:chw",
        "--outputIOFormats=fp16:chw",
        "--builderOptimizationLevel=2",
        "--memPoolSize=workspace:1400",
        "--timingCacheFile=" + join(work, "tactics.cache"),
        "--skipInference",
      ],
      signal,
      "ai",
      20 * 60 * 1000,
    );
    if (((await info(engine))?.size ?? 0) < 10000) throw new CinemaError("ai");
  }
  await run(
    join(root, "python.exe"),
    [
      "-B",
      "-c",
      "import sys,vapoursynth as vs; vs.core.std.LoadPlugin(path=sys.argv[1]); print(vs.core.trt.Version()['version'])",
      join(rt, "vstrt.dll"),
    ],
    signal,
    "ai",
  );
  if (!(await info(join(vs, "vapoursynth", "vsscript.dll")))?.isFile()) throw new CinemaError("ai");
  const ai: Inventory = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile()) throw new CinemaError("ai");
    const file = join(entry.parentPath, entry.name);
    const path = member.parse(file.slice(target.length + 1).replaceAll("\\", "/"));
    ai[path] = await hashFile(file, signal);
  }
  return ai;
}

// Only write into a newly allocated, unpublished version. Old installations
// contribute individually verified files, never a whole directory or a script.
export async function stage(
  job: ReturnType<typeof plan>,
  stageDir: string,
  work: string,
  cache: string,
  archives: Map<Component, string>,
  current: Version | undefined,
  root: string,
  signal: AbortSignal,
  model: (index: number) => void,
) {
  const { pack, valid, needed, buildAI, withAI } = job;
  const seven = join(work, "x64", "7za.exe");
  if (archives.has("extractor")) {
    await run(
      archives.get("extractor")!,
      ["x", archives.get("extra")!, "-o" + work, "-y", "x64\\7za.exe"],
      signal,
      "integrity",
    );
  }
  const put = async (path: string, source: string, expected: string) => {
    signal.throwIfAborted();
    const dest = join(stageDir, path);
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(source, dest);
    if ((await hashFile(dest, signal)) !== expected) throw new CinemaError("integrity");
  };
  for (const [path, contents] of Object.entries(pack.files)) {
    const dest = join(stageDir, path);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, contents, { flag: "wx" });
  }
  for (const asset of pack.assets) {
    const unpacked = join(work, asset.type);
    const input = join(cache, filename(asset));
    if (needed.includes(asset) && asset.outputs[0]?.entry) {
      await run(
        seven,
        [
          "x",
          input,
          "-o" + unpacked,
          "-y",
          ...asset.outputs.map((out) => out.entry!.replaceAll("/", "\\")),
        ],
        signal,
        "integrity",
      );
    }
    for (const out of asset.outputs) {
      const from =
        current && valid[out.path] === out.sha256
          ? join(root, current.id, out.path)
          : out.entry
            ? join(unpacked, out.entry)
            : input;
      await put(out.path, from, out.sha256);
    }
  }
  await run(join(stageDir, "mpv.exe"), ["--no-config", "--version"], signal, "unsupported", 15000);
  if (!withAI) return;
  if (buildAI) return compile(seven, archives, work, stageDir, signal, model);
  if (!current?.ai) throw new CinemaError("integrity");
  for (const [path, hash] of Object.entries(current.ai))
    await put(path, join(root, current.id, path), hash);
  return current.ai;
}
