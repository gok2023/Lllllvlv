import { randomBytes } from "node:crypto";
import {
  mkdtemp,
  open,
  readFile,
  readdir,
  rename,
  rm,
  rmdir,
  statfs,
  unlink,
  writeFile,
} from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { cinemaPlayerId, type CinemaAction, type CinemaState } from "../../src/shared/mpv-cinema";
import type { Player } from "../../src/shared/types";
import {
  bytesOf,
  CinemaError,
  digest,
  directory,
  fetchAssets,
  fetchPackage,
  filename,
  hashFile,
  info,
  isAI,
  isTool,
  member,
  safeFile,
  signedPackage,
  type CinemaPackage,
  type Download,
} from "./cinema-package";
import { inspect, inventory, plan, stage, type Version } from "./cinema-install";

const version = z.strictObject({
  id: z.string().regex(/^v-[a-z0-9]{6}$/i),
  pack: z.unknown().transform(signedPackage),
  ai: z
    .record(
      member.refine((p) => p.startsWith("portable_config/runtime-ai/")),
      digest,
    )
    .optional(),
});
const indexSchema = z.strictObject({
  highest: z.number().int().nonnegative(),
  active: version.optional(),
  previous: version.optional(),
});
type Index = z.infer<typeof indexSchema>;
const stateName = "managed.json";

async function ensureClosed(folder: string) {
  if (!(await safeFile(folder, "mpv.exe"))) return;
  // Windows denies write access to an executable mapped by a running process.
  // Probe without truncating, renaming, stopping a process or matching by name.
  for (let attempt = 0; ; attempt++) {
    try {
      await (await open(join(folder, "mpv.exe"), "r+")).close();
      return;
    } catch {
      if (attempt >= 6) throw new CinemaError("busy");
      await delay(200);
    }
  }
}

async function retire(root: string, old: Version) {
  const folder = join(root, old.id);
  if (!(await directory(root, old.id, false))) return false;
  await ensureClosed(folder);
  const dirs = new Set<string>();
  for (const [path, sha] of Object.entries(inventory(old))) {
    if (!(await safeFile(folder, path))) continue;
    const file = join(folder, path);
    if ((await hashFile(file)) !== sha) continue;
    if (path.endsWith(".py") && path.startsWith("portable_config/runtime-ai/")) {
      const cache = join(dirname(file), "__pycache__");
      const bytecode = path.slice(path.lastIndexOf("/") + 1, -3) + ".cpython-314.pyc";
      if (
        (await directory(dirname(file), "__pycache__", false)) &&
        (await safeFile(cache, bytecode))
      ) {
        await unlink(join(cache, bytecode));
        dirs.add(cache);
      }
    }
    await unlink(file);
    for (let dir = dirname(file); dir !== folder; dir = dirname(dir)) dirs.add(dir);
  }
  // mpv creates this empty folder even when the shader cache is redirected.
  if (
    (await directory(folder, "portable_config", false)) &&
    (await directory(join(folder, "portable_config"), "cache", false))
  )
    dirs.add(join(folder, "portable_config", "cache"));
  for (const dir of [...dirs].sort((a, b) => b.length - a.length)) await rmdir(dir).catch(() => {});
  // User files, changed configurations and their parents are never recursively removed.
  return rmdir(folder).then(
    () => false,
    () => true,
  );
}

// A failed AI download can be several GiB. Forget only verified files from
// this signed package, and only the shader cache produced by this player.
async function clearCaches(root: string, pack: CinemaPackage) {
  if (await directory(root, "cache", false)) {
    const shaderCache = join(root, "cache");
    for (const file of await readdir(shaderCache, { withFileTypes: true })) {
      if (file.isFile() && /^shader_[0-9a-f]{16}$/.test(file.name))
        await unlink(join(shaderCache, file.name));
    }
    await rmdir(shaderCache).catch(() => {});
  }
  const downloads = join(root, "downloads");
  if (
    !(await directory(root, "downloads", false)) ||
    !(await directory(downloads, pack.source, false))
  )
    return;
  const cache = join(downloads, pack.source);
  for (const asset of pack.assets) {
    const file = join(cache, filename(asset));
    if ((await safeFile(cache, filename(asset))) && (await hashFile(file)) === asset.sha256)
      await unlink(file);
  }
  await rmdir(cache).catch(() => {});
  await rmdir(downloads).catch(() => {});
}

export class CinemaUpdates {
  state: CinemaState = { status: "idle" };
  readonly root: string;
  private index: Index = { highest: 0 };
  private candidate?: CinemaPackage;
  private operation?: { controller: AbortController; done: Promise<void> };
  private blocked = false;
  private damaged = false;
  constructor(
    private readonly data: string,
    private readonly download: Download,
    private readonly publish: () => void,
    private readonly register: (player?: Player) => Promise<void>,
    private readonly playing: () => boolean,
  ) {
    this.root = join(data, "players", "mpv-cinema");
  }
  get busy() {
    return Boolean(this.operation);
  }
  get player(): Player | undefined {
    const active = this.index.active;
    if (!active) return;
    return {
      id: cinemaPlayerId,
      kind: "mpv",
      name: "mpv Cinema",
      manual: true,
      executable: join(this.root, active.id, "mpv.exe"),
      prefixArgs: [
        "--screenshot-dir=" + join(this.data, "screenshots", "mpv-cinema"),
        "--gpu-shader-cache-dir=" + join(this.root, "cache"),
      ],
    };
  }
  private async folders(create: boolean) {
    if (!(await directory(this.data, "players", create))) return false;
    return directory(join(this.data, "players"), "mpv-cinema", create);
  }
  private async preparePlayer() {
    await directory(this.data, "screenshots");
    await directory(join(this.data, "screenshots"), "mpv-cinema");
    await directory(this.root, "cache");
  }
  private summary(): Pick<CinemaState, "installed" | "previous"> {
    const { active, previous } = this.index;
    return {
      installed: active && {
        revision: active.pack.revision,
        notes: active.pack.notes,
        ai: Boolean(active.ai),
        aiBytes: bytesOf(active.pack.assets.filter((a) => isAI(a) || isTool(a))),
        damaged: this.damaged,
      },
      previous: previous?.pack.revision,
    };
  }
  private report(next: CinemaState) {
    this.state = { ...this.summary(), ...next };
    this.publish();
  }
  async load() {
    try {
      if ((await this.folders(false)) && (await safeFile(this.root, stateName))) {
        const file = join(this.root, stateName);
        if (((await info(file))?.size ?? 0) > 3 * 1024 * 1024) throw new CinemaError("integrity");
        this.index = indexSchema.parse(JSON.parse(await readFile(file, "utf8")));
        const { active, previous, highest } = this.index;
        if (
          (active && active.pack.revision > highest) ||
          (previous && (!active || previous.id === active.id || previous.pack.revision > highest))
        )
          throw new CinemaError("integrity");
        if (active) {
          this.damaged =
            !(await directory(this.root, active.id, false)) ||
            !(await safeFile(join(this.root, active.id), "mpv.exe"));
          await this.preparePlayer();
        }
      }
      await this.register(this.player);
      this.blocked = false;
      this.state = { status: "idle", ...this.summary() };
    } catch {
      // Leave an unreadable installation alone. It must not prevent app startup.
      this.blocked = true;
      this.state = { status: "error", issue: "access" };
    }
  }

  private async save(index: Index) {
    const temporary = join(this.root, "index-" + randomBytes(8).toString("hex") + ".tmp");
    await writeFile(temporary, JSON.stringify(index), { flag: "wx" });
    try {
      await rename(temporary, join(this.root, stateName));
    } finally {
      await unlink(temporary).catch(() => {});
    }
  }
  private async unlocked() {
    if (this.playing()) throw new CinemaError("busy");
    for (const v of [this.index.active, this.index.previous]) {
      if (v && (await directory(this.root, v.id, false))) await ensureClosed(join(this.root, v.id));
    }
  }
  private async commit(next: Index, signal: AbortSignal) {
    await this.unlocked();
    signal.throwIfAborted();
    this.report({ status: next.active ? "installing" : "removing" });
    const old = this.index;
    await this.save(next);
    this.index = next;
    try {
      await this.register(this.player);
    } catch (error) {
      this.index = old;
      await this.save(old);
      await this.register(this.player).catch(() => {});
      throw error;
    }
    this.damaged = false;
    this.candidate = undefined;
    let saved = false;
    for (const v of [old.active, old.previous]) {
      if (v && v.id !== next.active?.id && v.id !== next.previous?.id) {
        if (await retire(this.root, v).catch(() => true)) saved = true;
      }
    }
    if (!next.active && old.active)
      await clearCaches(this.root, old.active.pack).catch(() => {
        saved = true;
      });
    const outcome = !next.active
      ? "uninstalled"
      : !old.active
        ? "installed"
        : next.active.pack.revision < old.active.pack.revision
          ? "rolled-back"
          : old.active.ai && !next.active.ai
            ? "ai-removed"
            : !old.active.ai && next.active.ai
              ? "ai-ready"
              : undefined;
    // Publish success in manage() after staged files and helpers are released.
    this.state = {
      ...this.summary(),
      status: next.active && next.active.pack.revision === next.highest ? "current" : "idle",
      outcome,
      saved,
    };
  }

  private async scan(signal: AbortSignal) {
    const active = this.index.active;
    if (!active) return {};
    const valid = (await directory(this.root, active.id, false))
      ? await inspect(join(this.root, active.id), active, signal)
      : {};
    this.damaged = Object.keys(valid).length !== Object.keys(inventory(active)).length;
    return valid;
  }
  private async latest(signal: AbortSignal) {
    const pack = await fetchPackage(this.download, signal);
    const { highest, active, previous } = this.index;
    if (
      pack.revision < highest ||
      [active, previous].some(
        (v) => v?.pack.revision === pack.revision && v.pack.signature !== pack.signature,
      )
    )
      throw new CinemaError("integrity");
    return pack;
  }
  // A background poll must never hash the running player's files, reinstall it
  // or compete with explicit management operations.
  async refresh() {
    const active = this.index.active;
    if (!active || this.blocked || this.busy || this.playing()) return;
    try {
      const pack = await this.latest(AbortSignal.timeout(30000));
      if (
        this.busy ||
        active !== this.index.active ||
        pack.revision <= active.pack.revision ||
        this.state.status === "error"
      )
        return;
      this.offer(pack, inventory(active));
    } catch {
      // Connection errors are reported on explicit checks only.
    }
  }
  private async check(signal: AbortSignal) {
    this.candidate = undefined;
    const pack = await this.latest(signal);
    const valid = await this.scan(signal);
    this.offer(pack, valid);
  }
  private offer(pack: CinemaPackage, valid: Record<string, string>) {
    const active = this.index.active;
    if (active?.pack.revision === pack.revision && !this.damaged) {
      this.report({ status: "current" });
      return;
    }
    const job = plan(pack, active, valid, Boolean(active?.ai));
    this.candidate = pack;
    this.report({
      status: "available",
      available: {
        revision: pack.revision,
        notes: pack.notes,
        bytes: bytesOf(job.needed),
        rebuildAI: job.buildAI,
      },
    });
  }
  private async rollback(signal: AbortSignal) {
    const { previous, active, highest } = this.index;
    if (!previous || !active) throw new CinemaError("changed");
    if (!(await directory(this.root, previous.id, false))) throw new CinemaError("integrity");
    const verified = await inspect(join(this.root, previous.id), previous, signal);
    if (Object.keys(verified).length !== Object.keys(inventory(previous)).length)
      throw new CinemaError("integrity");
    await this.commit({ highest, active: previous }, signal);
  }
  private async install(
    action: "install" | "install-ai" | "remove-ai",
    signal: AbortSignal,
    allowRebuild: boolean,
  ) {
    const { active, previous, highest } = this.index;
    const aiOnly = action !== "install";
    if (aiOnly && !active) throw new CinemaError("changed");
    const pack = aiOnly ? active!.pack : (this.candidate ?? (await this.latest(signal)));
    const valid = await this.scan(signal);
    const withAI = aiOnly ? action === "install-ai" : Boolean(active?.ai);
    const job = plan(pack, active, valid, withAI, action === "install-ai");
    if (job.buildAI && !aiOnly && !allowRebuild) throw new CinemaError("changed");
    if (!aiOnly && active?.pack.signature === pack.signature && !this.damaged) {
      this.report({ status: "current" });
      return;
    }
    await this.unlocked();
    const space = await statfs(this.root);
    if (space.bavail * space.bsize < (job.buildAI ? 12 : withAI ? 1.5 : 0.6) * 1024 ** 3)
      throw new CinemaError("storage");
    await this.preparePlayer();
    await directory(this.root, "downloads");
    const downloads = join(this.root, "downloads");
    await directory(downloads, pack.source);
    const cache = join(downloads, pack.source);
    const total = bytesOf(job.needed);
    let last = 0;
    const progress = (received: number) => {
      const now = Date.now();
      if (now - last < 200 && received < total) return;
      last = now;
      this.report({ status: "downloading", cancellable: true, total, received });
    };
    if (total) progress(0);
    const archives = await fetchAssets(this.download, cache, job.needed, signal, progress);
    signal.throwIfAborted();
    this.report({ status: "installing", cancellable: true });
    const work = await mkdtemp(join(this.root, "work-"));
    let dir: string | undefined;
    try {
      dir = await mkdtemp(join(this.root, "v-"));
      const ai = await stage(
        job,
        dir,
        work,
        cache,
        archives,
        active,
        this.root,
        signal,
        (model) => {
          this.report({ status: "compiling", cancellable: true, model });
        },
      );
      const next = { id: dir.slice(this.root.length + 1), pack, ai };
      const restore =
        active && active.pack.revision !== pack.revision && !this.damaged
          ? active
          : previous && Boolean(previous.ai) === Boolean(ai)
            ? previous
            : undefined;
      await this.commit(
        { active: next, previous: restore, highest: Math.max(highest, pack.revision) },
        signal,
      );
      dir = undefined;
      for (const a of job.needed) await unlink(join(cache, filename(a))).catch(() => {});
      await rmdir(cache).catch(() => {});
      await rmdir(downloads).catch(() => {});
    } finally {
      // Only disposable directories allocated in this very call may be swept.
      await rm(work, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
      if (
        dir &&
        ![this.index.active, this.index.previous].some((v) => v && join(this.root, v.id) === dir)
      )
        await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    }
  }

  private cancel() {
    if (this.state.cancellable) this.operation?.controller.abort();
  }
  async shutdown() {
    this.cancel();
    await this.operation?.done;
  }
  async manage(action: Exclude<CinemaAction, "folder">) {
    if (action === "cancel") {
      this.cancel();
      return;
    }
    if (this.operation) return;
    const controller = new AbortController();
    const job = { controller, done: Promise.resolve() };
    this.operation = job;
    job.done = this.perform(action, controller.signal).finally(() => {
      this.operation = undefined;
      this.publish();
    });
    await job.done;
  }
  private async perform(action: Exclude<CinemaAction, "folder" | "cancel">, signal: AbortSignal) {
    if (this.blocked) {
      this.index = { highest: 0 };
      await this.load();
      if (this.blocked) return;
    }
    const previous = this.state;
    this.report({ status: action === "uninstall" ? "removing" : "checking", cancellable: true });
    try {
      await this.folders(true);
      if (action === "check") await this.check(signal);
      else if (action === "rollback") await this.rollback(signal);
      else if (action === "uninstall") await this.commit({ highest: this.index.highest }, signal);
      else await this.install(action, signal, Boolean(previous.available?.rebuildAI));
    } catch (error) {
      if (signal.aborted)
        this.report(
          previous.status === "available" && this.candidate
            ? previous
            : { status: "idle", outcome: "cancelled" },
        );
      else {
        const issue =
          error instanceof CinemaError
            ? error.issue
            : (error as NodeJS.ErrnoException).code === "ENOSPC"
              ? "storage"
              : "access";
        this.report({ status: "error", issue });
      }
    }
  }
}
