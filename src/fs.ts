import {
  closeSync, constants, fstatSync, ftruncateSync, lstatSync, openSync, opendirSync,
  readSync, writeFileSync, type Stats
} from "node:fs";
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { limits } from "./ir.js";

export class Usage extends Error {}
export type Skip = "unsafe" | "limit";
type Check = Stats | Skip | undefined;
const blocked = /^(?:\.git|\.env(?:\..*)?|\.ssh|\.aws|\.gnupg|\.npmrc|\.netrc|\.claude\.json|auth\.json|\.?credentials(?:\..*)?|con|prn|aux|nul|com\d|lpt\d)$/i;
export function validPart(name: string) {
  return !!name && !blocked.test(name) && !/[:\\/\x00-\x1f]|[. ]$/.test(name) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(name);
}
export function contains(root: string, path: string) {
  const rel = relative(root, path);
  return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}
function local(path: string) {
  if (/^[\\/]{2}|^[a-z]:(?![\\/])/i.test(path) || !path) throw new Usage("Use a local path.");
  return path;
}
export function absolute(base: string, path: string) {
  return resolve(local(base), local(path));
}
function ioError(e: unknown) {
  if (!(e instanceof Error) || !("code" in e)) throw e;
  return e.code;
}
function check(path: string, checkedParents?: Set<string>): Check {
  const root = parse(path).root;
  if (/^[\\/]{2}/.test(root)) return "unsafe";
  let current = root;
  let stat: Stats | undefined;
  const parts = path.slice(root.length).split(sep);
  if (parts.length > 128 || !parts.every(validPart)) return "unsafe";
  try {
    for (const part of parts) {
      current = join(current, part);
      if (current !== path && checkedParents?.has(current)) continue;
      // With the Node permission model, the grant itself is the outer boundary.
      if (current !== path && process.permission && !process.permission.has("fs.read", current)) continue;
      stat = lstatSync(current, { throwIfNoEntry: false });
      if (!stat) return undefined;
      if (stat.isSymbolicLink() || !(stat.isDirectory() || stat.isFile() && stat.nlink === 1)) return "unsafe";
      if (current !== path && !stat.isDirectory()) return "unsafe";
      if (stat.isDirectory()) checkedParents?.add(current);
    }
    return stat;
  } catch (e) {
    ioError(e);
    return "limit";
  }
}
function directory(path: string) {
  const info = check(path);
  if (!info || typeof info === "string" || !info.isDirectory()) {
    throw new Usage("Expected an accessible local directory without links.");
  }
}

export function workspace(start?: string, target?: string, demo = false) {
  const home = resolve(homedir());
  const cwd = absolute(process.cwd(), start ?? ".");
  if (contains(cwd, home) || [".claude", ".codex", ".agents"].some(dir => contains(join(home, dir), cwd))) {
    throw new Usage("Choose a project directory, not a home or provider directory.");
  }
  directory(cwd);
  let root = cwd;
  let git = false;
  let worktree = false;
  if (!demo) {
    for (let p = cwd; p !== dirname(p) && !contains(p, home); p = dirname(p)) {
      if (process.permission && !process.permission.has("fs.read", p)) break;
      try {
        const marker = lstatSync(join(p, ".git"), { throwIfNoEntry: false });
        if (marker?.isDirectory() || marker?.isFile()) {
          root = p;
          git = true;
          worktree = marker.isFile();
          break;
        }
      } catch (e) {
        ioError(e);
        throw new Usage("Cannot establish project boundary.");
      }
    }
  }
  if (contains(root, home)) throw new Usage("The project boundary cannot include the home directory.");
  const levels = [root];
  for (const part of relative(root, cwd).split(sep).filter(Boolean)) levels.push(join(levels.at(-1)!, part));
  if (levels.length > 33) throw new Usage("Choose a shallower project boundary.");
  const file = target ? absolute(cwd, target) : undefined;
  if (file) {
    if (!contains(cwd, file)) throw new Usage("Keep --target inside the launch directory.");
    const info = check(file);
    if (typeof info === "string" || info && !info.isFile()) throw new Usage("Use a safe target file.");
  }
  return { root, cwd, home, levels, file, git, worktree, demo };
}
export type Workspace = ReturnType<typeof workspace>;

type Read = { text: string; bytes: number } | Skip | undefined;
function same(a: Stats, b: Stats) {
  return b.isFile() && b.nlink === 1 && a.dev === b.dev && a.ino === b.ino && a.size === b.size &&
    a.mtimeMs === b.mtimeMs;
}
export class SafeFS {
  private files = 0;
  private bytes = 0;
  private cache = new Map<string, Read>();
  private checkedParents = new Set<string>();
  private inputs = new Set<string>();
  private identity = new Set<string>();

  read(root: string, path: string): Read {
    if (!contains(root, path)) return "unsafe";
    if (this.cache.has(path)) return this.cache.get(path);
    this.inputs.add(path.toLowerCase());
    const result = this.readOnce(path);
    this.cache.set(path, result);
    return result;
  }

  private readOnce(path: string): Read {
    const stat = check(path, this.checkedParents);
    if (!stat || typeof stat === "string") return stat;
    if (!stat.isFile()) return "unsafe";
    this.identity.add(`${stat.dev}:${stat.ino}`);
    if (++this.files > limits.files || stat.size > limits.fileBytes ||
        this.bytes + stat.size > limits.totalBytes) return "limit";
    this.bytes += stat.size;
    try {
      const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
      try {
        // On Windows a read-only open can advance ctime, so compare it only within the descriptor lifetime.
        const opened = fstatSync(fd);
        if (!same(stat, opened)) return "unsafe";
        const data = Buffer.alloc(stat.size);
        let offset = 0;
        while (offset < data.length) {
          const count = readSync(fd, data, offset, data.length - offset, offset);
          if (!count) return "limit";
          offset += count;
        }
        const after = fstatSync(fd);
        if (!same(opened, after) || opened.ctimeMs !== after.ctimeMs) return "limit";
        return { text: new TextDecoder("utf-8", { fatal: true }).decode(data), bytes: stat.size };
      } finally {
        closeSync(fd);
      }
    } catch (e) {
      ioError(e);
      return "limit";
    }
  }

  list(root: string, path: string, max = limits.directoryEntries) {
    if (!contains(root, path)) return "unsafe";
    const stat = check(path, this.checkedParents);
    if (!stat || typeof stat === "string") return stat;
    if (!stat.isDirectory()) return "unsafe";
    const entries = [];
    try {
      const dir = opendirSync(path);
      try {
        for (let item = dir.readSync(); item; item = dir.readSync()) {
          if (entries.length >= max) return "limit";
          entries.push(item);
        }
      } finally {
        dir.closeSync();
      }
      return entries.sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1);
    } catch (e) {
      ioError(e);
      return "limit";
    }
  }

  write(out: string, overwrite: boolean, data: string) {
    const path = absolute(process.cwd(), out);
    directory(dirname(path));
    const stat = check(path);
    if (typeof stat === "string" || (stat && (!overwrite || !stat.isFile() ||
        this.identity.has(`${stat.dev}:${stat.ino}`))) || this.inputs.has(path.toLowerCase()) ||
        !validPart(basename(path))) throw new Usage("Refused unsafe, existing or input output path.");
    try {
      const flags = constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
      const fd = openSync(path, stat ? flags : flags | constants.O_CREAT | constants.O_EXCL, 0o600);
      try {
        if (stat) {
          if (!same(stat, fstatSync(fd))) throw new Usage("Output changed during validation.");
          ftruncateSync(fd);
        }
        writeFileSync(fd, data);
      } finally {
        closeSync(fd);
      }
    } catch (e) {
      if (e instanceof Usage) throw e;
      ioError(e);
      throw new Usage("Could not write the report to a safe file.");
    }
  }
}
