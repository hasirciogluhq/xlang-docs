// Reads content/ from disk for the build: which pages there are, their addresses and the menu of each tab.
//
// A page is `NAME.mdx`, its translation `NAME.tr.mdx` beside it. The menu of a tab is `meta.json` in its folder
// (`meta.tr.json` for the names in Turkish): { "groups": [{ "title": "Basics", "pages": ["index", "types", "reference/*"] }] }.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import { LOCALES, type Locale, TABS, tabOf } from "../site.ts";

export const ROOT = join(import.meta.dirname, "../..");
export const CONTENT = join(ROOT, "content");

export type Page = {
  /** The file below content/ that is shown: `language/classes.mdx`. */
  file: string;
  url: string;
  title: string;
  description: string;
  dir: string;
  /** False when a page in another language shows the English text, since it has no translation yet. */
  translated: boolean;
  /** Written by scripts/generate.ts: there is no file to edit. */
  generated: boolean;
};
/** The pages of a hidden group are reached by a link and by the search, not by the menu. */
export type Group = { title: string; hidden?: true; pages: { title: string; url: string }[] };
export type Nav = { locales: Locale[]; pages: Record<string, Page[]>; menus: Record<string, Record<string, Group[]>> };

const DEFAULT = LOCALES[0];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".mdx"))
    .map((e) => relative(CONTENT, join(e.parentPath, e.name)).replaceAll("\\", "/"))
    .sort();
}

export function splitFrontmatter(text: string): { data: Record<string, string>; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  return m ? { data: parse(m[1]!) ?? {}, body: text.slice(m[0].length) } : { data: {}, body: text };
}

const localeOf = (file: string): Locale => LOCALES.slice(1).find((l) => file.endsWith(`.${l}.mdx`)) ?? DEFAULT;

/** `language/classes.mdx` is `/language/classes/`; `start/index.mdx` is the front page. */
function urlOf(source: string, locale: Locale): string {
  const path = source.replace(/\.mdx$/, "").replace(/(^|\/)index$/, "");
  const url = path === "start" ? "/" : `/${path}/`;
  return locale === DEFAULT ? url : `/${locale}${url}`;
}

function describe(file: string) {
  const { data } = splitFrontmatter(readFileSync(join(CONTENT, file), "utf8"));
  if (!data.title || !data.description) throw new Error(`content/${file}: the front matter needs a title and a description`);
  return { title: String(data.title), description: String(data.description), generated: Boolean(data.generated) };
}

export function readNav(): Nav {
  const all = files(CONTENT);
  const sources = all.filter((f) => localeOf(f) === DEFAULT);
  for (const f of all) {
    const locale = localeOf(f);
    if (locale !== DEFAULT && !sources.includes(f.replace(`.${locale}.mdx`, ".mdx"))) throw new Error(`content/${f} translates a page that does not exist`);
  }
  const locales = LOCALES.filter((l) => l === DEFAULT || all.some((f) => localeOf(f) === l));

  const nav: Nav = { locales, pages: {}, menus: {} };
  for (const locale of locales) {
    const bySource = new Map<string, Page>();
    for (const source of sources) {
      const tab = tabOf(source);
      if (!tab) throw new Error(`content/${source} is in no tab of src/site.ts`);
      const own = source.replace(/\.mdx$/, `.${locale}.mdx`);
      const translated = locale === DEFAULT || all.includes(own);
      const file = translated && locale !== DEFAULT ? own : source;
      bySource.set(source, { file, url: urlOf(source, locale), ...describe(file), dir: tab.dir, translated });
    }
    const menus: Record<string, Group[]> = {};
    const shown = new Set<string>();
    for (const tab of TABS) {
      const inTab = [...bySource].filter(([, p]) => p.dir === tab.dir);
      if (inTab.length === 0) continue;
      const groups = menuOf(tab.dir, locale, new Map(inTab), shown);
      menus[tab.dir] = groups;
    }
    for (const source of bySource.keys()) if (!shown.has(source)) throw new Error(`content/${source} is missing from the meta.json of its tab`);
    nav.menus[locale] = menus;
    // Menu order, which is also the order of "next page" and of the text files.
    const order = Object.values(menus).flatMap((g) => g.flatMap((x) => x.pages.map((p) => p.url)));
    nav.pages[locale] = [...bySource.values()].sort((a, b) => order.indexOf(a.url) - order.indexOf(b.url));
  }
  return nav;
}

function menuOf(dir: string, locale: Locale, pages: Map<string, Page>, shown: Set<string>): Group[] {
  const own = join(CONTENT, dir, `meta.${locale}.json`);
  const path = locale !== DEFAULT && existsSync(own) ? own : join(CONTENT, dir, "meta.json");
  if (!existsSync(path)) throw new Error(`content/${dir}/meta.json is missing`);
  const meta = JSON.parse(readFileSync(path, "utf8")) as { groups: { title: string; hidden?: true; pages: string[] }[] };
  return meta.groups.map(({ title, hidden, pages: names }) => ({
    title,
    ...(hidden && { hidden }),
    pages: names.flatMap((name) => {
      // `errors/*` is every page of the folder that no group before it has named.
      const wanted = name.endsWith("/*") ? [...pages.keys()].filter((f) => f.startsWith(`${dir}/${name.slice(0, -1)}`) && !shown.has(f)) : [`${dir}/${name}.mdx`];
      return wanted.map((file) => {
        const page = pages.get(file);
        if (!page) throw new Error(`content/${dir}/meta.json names ${name}, which does not exist`);
        shown.add(file);
        return { title: page.title, url: page.url };
      });
    }),
  }));
}
