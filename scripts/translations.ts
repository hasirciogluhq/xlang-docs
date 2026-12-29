// Lists, for each other language, the pages without a translation and the ones whose English text changed after it was translated.
//
//   bun run translations [LOCALE]
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CONTENT, ROOT } from "../src/build/content.ts";
import { LOCALES } from "../src/site.ts";

const changed = (file: string) => Number(Bun.spawnSync(["git", "log", "-1", "--format=%ct", "--", `content/${file}`], { cwd: ROOT }).stdout.toString().trim() || 0);
const wanted = process.argv[2] ? [process.argv[2]] : LOCALES.slice(1);
const pages = readdirSync(CONTENT, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".mdx") && !LOCALES.some((l) => f.endsWith(`.${l}.mdx`)))
  .filter((f) => Bun.spawnSync(["git", "check-ignore", "-q", `content/${f}`], { cwd: ROOT }).exitCode !== 0)
  .sort();

for (const locale of wanted) {
  const missing: string[] = [];
  const old: string[] = [];
  for (const page of pages) {
    const own = page.replace(/\.mdx$/, `.${locale}.mdx`);
    if (!existsSync(join(CONTENT, own))) missing.push(page);
    else if (changed(page) > changed(own)) old.push(page);
  }
  console.log(`${locale}: ${pages.length - missing.length - old.length} of ${pages.length} pages are up to date`);
  for (const page of old) console.log(`  changed since:  content/${page}`);
  for (const page of missing) console.log(`  missing:        content/${page}`);
}
