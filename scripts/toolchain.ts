// The newest released compiler, stdlib and packages, downloaded to .cache/. The pages describe these and the examples run on them.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/build/content.ts";

const CACHE = join(ROOT, ".cache");
const OWNER = "https://github.com/hasirciogluhq";
const DAY = 24 * 60 * 60 * 1000;

export type Toolchain = { xlc: string; xlcVersion: string; std: string; stdVersion: string; flags: string[] };

type Release = { tag_name: string; draft: boolean; assets: { name: string }[] };

async function newest(repository: string): Promise<string> {
  // GitHub answers only 60 requests an hour without a token.
  const token = process.env.GITHUB_TOKEN ?? (Bun.which("gh") ? Bun.spawnSync(["gh", "auth", "token"]).stdout.toString().trim() : "");
  const answer = await fetch(`https://api.github.com/repos/hasirciogluhq/${repository}/releases?per_page=20`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!answer.ok) throw new Error(`releases of ${repository}: status ${answer.status}`);
  const release = ((await answer.json()) as Release[]).find((r) => !r.draft && r.assets.length > 0);
  if (!release) throw new Error(`${repository} has no release`);
  return release.tag_name;
}

/** The versions in use: asked once a day, `XLC_VERSION` and `STD_VERSION` win. */
async function versions(): Promise<{ xlc: string; std: string }> {
  const file = join(CACHE, "versions.json");
  let known: { xlc: string; std: string } | undefined;
  if (existsSync(file)) known = JSON.parse(readFileSync(file, "utf8"));
  if (!known || Date.now() - statSync(file).mtimeMs > DAY) {
    const [xlc, std] = await Promise.all([newest("xlc"), newest("xl-std")]);
    known = { xlc, std };
    mkdirSync(CACHE, { recursive: true });
    await Bun.write(file, JSON.stringify(known));
  }
  return { xlc: process.env.XLC_VERSION ?? known.xlc, std: process.env.STD_VERSION ?? known.std };
}

async function unpack(address: string, to: string, strip: number) {
  if (existsSync(to)) return;
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address}: status ${answer.status}`);
  const part = `${to}.part`;
  rmSync(part, { recursive: true, force: true });
  mkdirSync(part, { recursive: true });
  const archive = join(part, "archive.tar.gz");
  await Bun.write(archive, await answer.arrayBuffer());
  const done = Bun.spawnSync(["tar", "xzf", archive, "-C", part, `--strip-components=${strip}`]);
  if (!done.success) throw new Error(`${address}: ${done.stderr}`);
  rmSync(archive);
  renameSync(part, to);
}

export async function toolchain(): Promise<Toolchain> {
  const { xlc, std } = await versions();
  const system = `${process.platform === "darwin" ? "darwin" : "linux"}_${process.arch === "arm64" ? "arm64" : "amd64"}`;
  const xlcDir = join(CACHE, "xlc", xlc);
  const stdDir = join(CACHE, "std", std);
  mkdirSync(join(CACHE, "xlc"), { recursive: true });
  mkdirSync(join(CACHE, "std"), { recursive: true });
  await Promise.all([
    unpack(`${OWNER}/xlc/releases/download/${xlc}/xlc_${xlc.slice(1)}_${system}.tar.gz`, xlcDir, 0),
    unpack(`${OWNER}/xl-std/releases/download/${std}/xl-std_${std.slice(1)}.tar.gz`, stdDir, 1),
  ]);
  return {
    xlc: join(xlcDir, "xlc"),
    xlcVersion: xlc,
    std: stdDir,
    stdVersion: std,
    flags: ["-M", `std=${stdDir}`, "--import", "std", "-DfeatureDefaultAllocator=true"],
  };
}

export type Source = { id: string; version: string; dir: string; root: string; description: string };
type Manifest = { package?: { root?: string; description?: string }; dependencies?: Record<string, unknown> };

/** Clones a package at `version` and everything it depends on. The first version that is asked for wins. */
export function clonePackages(wanted: { id: string; version: string }[]): Map<string, Source> {
  const found = new Map<string, Source>();
  const queue = [...wanted];
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { id, version } = next;
    if (found.has(id)) continue;
    const dir = join(CACHE, "packages", `${id.replaceAll("/", "_")}@${version}`);
    if (!existsSync(dir)) {
      const done = Bun.spawnSync(["git", "clone", "-q", "--depth", "1", "--branch", version, `https://${id}`, `${dir}.part`]);
      if (!done.success) throw new Error(`${id} ${version}: ${done.stderr}`);
      renameSync(`${dir}.part`, dir);
    }
    const manifest = Bun.TOML.parse(readFileSync(join(dir, "xlang.toml"), "utf8")) as Manifest;
    found.set(id, { id, version, dir, root: join(dir, manifest.package?.root ?? "."), description: manifest.package?.description ?? "" });
    for (const [name, value] of Object.entries(manifest.dependencies ?? {})) {
      const tag = typeof value === "string" ? value : (value as { version?: string }).version;
      if (tag) queue.push({ id: name, version: tag });
    }
  }
  return found;
}
