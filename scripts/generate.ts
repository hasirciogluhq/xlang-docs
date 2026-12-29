// What is written by a program and not by hand: the package list, the references of the stdlib and of the packages that have a tab, the
// pages of the error codes. Run it before a build. None of its pages is kept in git.
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTENT } from "../src/build/content.ts";
import { TABS } from "../src/site.ts";
import { firstSentence, referencePage } from "./api.ts";
import { writeErrors } from "./errors.ts";
import { writePackages } from "./packages.ts";
import { clonePackages, toolchain } from "./toolchain.ts";

const [tools, packages] = await Promise.all([toolchain(), writePackages()]);
console.log(`xlc ${tools.xlcVersion}, xl-std ${tools.stdVersion}`);

if (existsSync(join(CONTENT, "compiler"))) await writeErrors(tools.xlcVersion);

if (existsSync(join(CONTENT, "std"))) {
  const out = join(CONTENT, "std/reference");
  rmSync(out, { recursive: true, force: true });
  const write = async (path: string) => {
    const index = join(tools.std, path, "index.xl");
    const text = referencePage({
      index,
      spec: `std/${path}`,
      title: `std/${path}`,
      description: `Every function and type of std/${path}, version ${tools.stdVersion}: ${firstSentence(index)}`,
      source: (file) => `https://github.com/hasirciogluhq/xl-std/blob/${tools.stdVersion}/src/${relative(tools.std, file)}`,
    });
    if (text) await Bun.write(join(out, `${path.replaceAll("/", "-")}.mdx`), text);
  };
  for (const area of readdirSync(tools.std, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    // crypto is too long for one page: a page for each of its folders.
    const parts = area.name === "crypto" ? readdirSync(join(tools.std, "crypto"), { withFileTypes: true }).filter((e) => e.isDirectory()) : [];
    if (parts.length > 0) for (const p of parts) await write(`crypto/${p.name}`);
    else await write(area.name);
  }
}

const tabs = TABS.filter((t) => t.package && existsSync(join(CONTENT, t.dir)));
const wanted = tabs.map((t) => packages.find((p) => p.name === t.package)!);
const sources = clonePackages(wanted.map((p) => ({ id: p.id, version: p.latest })));
for (const [i, tab] of tabs.entries()) {
  const it = sources.get(wanted[i]!.id)!;
  const text = referencePage({
    index: join(it.root, "index.xl"),
    spec: it.id,
    title: `${tab.title} reference`,
    description: `Every function and type of ${tab.package}, version ${it.version}.`,
    source: (file) => `https://${it.id}/blob/${it.version}/${relative(it.dir, file)}`,
  });
  if (text) await Bun.write(join(CONTENT, tab.dir, "reference.mdx"), text);
}
console.log(`references of packages: ${tabs.length}`);
