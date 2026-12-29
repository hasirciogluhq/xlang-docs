// Writes data/packages.json: the packages of the registry, most used first. Keeps the old file when the registry cannot be read.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../src/build/content.ts";
import { REGISTRY } from "../src/site.ts";

export type Entry = { id: string; name: string; description: string; latest: string; license: string; keywords: string[]; dependents: number };
const FILE = join(ROOT, "data/packages.json");

export async function writePackages(): Promise<Entry[]> {
  try {
    const all: Entry[] = [];
    for (let page = 1; ; page++) {
      const answer = await fetch(`${REGISTRY}/api/v1/packages?sort=dependents&size=100&page=${page}`, { signal: AbortSignal.timeout(20_000) });
      if (!answer.ok) throw new Error(`status ${answer.status}`);
      const { total, packages } = (await answer.json()) as { total: number; packages: Entry[] };
      all.push(...packages);
      if (all.length >= total || packages.length === 0) break;
    }
    if (all.length === 0) throw new Error("no package");
    const kept = all.map(({ id, name, description, latest, license, keywords, dependents }) => ({ id, name, description, latest, license, keywords, dependents }));
    await Bun.write(FILE, `${JSON.stringify(kept, null, 1)}\n`);
    console.log(`packages: ${kept.length}`);
    return kept;
  } catch (e) {
    if (!existsSync(FILE)) throw e;
    console.warn(`packages: the registry could not be read (${e}); data/packages.json stays as it is`);
    return JSON.parse(readFileSync(FILE, "utf8"));
  }
}
