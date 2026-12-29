// Runs after `vite build`: puts the text files beside the pages in dist/client, then checks the result as a reader without
// JavaScript sees it. What it writes: PAGE.md, llms.txt, llms-full.txt (whole site and each tab), xlang.md, search-index.json,
// examples/, revision.txt, sitemap.xml, robots.txt, 404.html.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTENT, type Page, readNav, ROOT, splitFrontmatter } from "../src/build/content.ts";
import { markdownUrl } from "../src/lib/address.ts";
import type { SearchIndex } from "../src/lib/search.ts";
import { BASE, LOCALES, ORIGIN, SECTIONS, TABS } from "../src/site.ts";
import { toMarkdown, toSections } from "./markdown.ts";

const OUT = join(ROOT, "dist/client");
const SITE = ORIGIN + BASE;
const nav = readNav();
const write = (path: string, text: string) => Bun.write(join(OUT, path), text);

type Text = Page & { locale: (typeof LOCALES)[number]; markdown: string; sections: SearchIndex["pages"][number]["sections"] };
const texts: Text[] = nav.locales.flatMap((locale) =>
  nav.pages[locale]!.map((page) => {
    const source = splitFrontmatter(readFileSync(join(CONTENT, page.file), "utf8")).body;
    const body = toMarkdown(source, page.file).trim();
    return { ...page, locale, markdown: `# ${page.title}\n\n${page.description}\n\n${body}\n`, sections: toSections(source, page.file) };
  }),
);
const english = texts.filter((t) => t.locale === LOCALES[0]);
const tabTitle = (dir: string) => TABS.find((t) => t.dir === dir)!.title;

for (const t of texts) {
  const footer = `\n---\n\nPage: ${SITE}${t.url} | All pages: ${SITE}/llms.txt\n`;
  await write(markdownUrl(t.url), t.markdown + footer);
}

// The list of all pages, and the full text in one file and by tab.
const whole = (pages: Text[]) => pages.map((t) => `<!-- ${SITE}${markdownUrl(t.url)} -->\n${t.markdown}`).join("\n---\n\n");
const onePage = english.find((t) => t.url === "/language/one-page/");
if (onePage) await write("/xlang.md", onePage.markdown);

const lines = [
  "# xlang",
  "",
  "> xlang is a compiled, statically typed systems language: Go-like syntax, ownership without a garbage collector, native code for macOS, Linux, Windows and machines without an OS. `xl` is its tool (projects, builds, packages), `xlc` its compiler.",
  "",
  ...(onePage ? [`Read this first before you write xlang: [the language on one page](${SITE}/xlang.md). xlang is young: do not guess its syntax from Rust, Go or C.`, ""] : []),
  `Every page is plain Markdown at the addresses below. The whole text in one file: ${SITE}/llms-full.txt . Every example program as a file: ${SITE}/examples/index.txt . Search index: ${SITE}/search-index.json . Packages: https://xl-packages.hasircioglu.workers.dev/llms.txt`,
  "",
];
for (const section of SECTIONS) {
  for (const tab of section.tabs) {
    const pages = english.filter((t) => t.dir === tab.dir);
    if (pages.length === 0) continue;
    const full = `/${tab.dir}/llms-full.txt`;
    await write(full, whole(pages));
    lines.push(`## ${tab.title}`, "", `All of it in one file: ${SITE}${full}`, "");
    for (const t of pages) lines.push(`- [${t.title}](${SITE}${markdownUrl(t.url)}): ${t.description}`);
    lines.push("");
  }
}
await write("/llms.txt", lines.join("\n"));
await write("/llms-full.txt", whole(english));

// Each whole program of the pages as a file of its own, to download or to read. `.txt` too, since GitHub Pages sends an unknown ending
// as a download.
const programs = ["# Every whole program of the documentation. Add .txt to an address to read it in a browser.", ""];
for (const t of english) {
  const source = readFileSync(join(CONTENT, t.file), "utf8");
  let n = 0;
  for (const [, words = "", code = ""] of source.matchAll(/^```xlang([^\n]*)\n([\s\S]*?)^```$/gm)) {
    if (/\b(fragment|signature|file)\b|fails=/.test(words) || !/^@entry/m.test(code)) continue;
    n += 1;
    const path = `/examples/${t.url.split("/").filter(Boolean).join("-") || "start"}${n > 1 ? `-${n}` : ""}.xl`;
    const text = `// ${t.title}: ${SITE}${t.url}\n${code}`;
    await write(path, text);
    await write(`${path}.txt`, text);
    programs.push(`${SITE}${path} - ${t.title}: ${t.description}`);
  }
}
await write("/examples/index.txt", `${programs.join("\n")}\n`);

const pages = texts
  .filter((t) => t.translated)
  .map((t) => ({ url: t.url, markdown: markdownUrl(t.url), locale: t.locale, tab: tabTitle(t.dir), title: t.title, description: t.description, sections: t.sections }));
const revision = createHash("sha256")
  .update(texts.map((t) => t.url + t.markdown).join("\0"))
  .digest("hex")
  .slice(0, 16);
await write("/search-index.json", JSON.stringify({ version: 1, revision, site: SITE, pages } satisfies SearchIndex));
await write("/revision.txt", `${revision}\n`);

await write(
  "/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${texts
    .filter((t) => t.translated)
    .map((t) => `<url><loc>${SITE}${t.url}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);
await write("/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
copyFileSync(join(OUT, "404/index.html"), join(OUT, "404.html"));

// The check.
const problems: string[] = [];
// Pages that others may link to before they are written.
const plannedFile = join(ROOT, "data/planned.txt");
const planned = new Set(existsSync(plannedFile) ? readFileSync(plannedFile, "utf8").split("\n").filter(Boolean) : []);
const waiting = new Set<string>();
const decode = (html: string) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&");
const squeeze = (s: string) => s.replace(/\s+/g, "");

const html = new Map<string, string>();
for (const t of texts) {
  const file = join(OUT, t.url, "index.html");
  if (!existsSync(file)) problems.push(`${t.url}: no HTML was made`);
  else html.set(t.url, readFileSync(file, "utf8"));
}
for (const t of texts) {
  const page = html.get(t.url);
  if (!page) continue;
  const shown = squeeze(decode(page));
  for (const s of t.sections) if (!shown.includes(squeeze(s.heading))) problems.push(`${t.url}: the HTML lacks the heading "${s.heading}"`);
  for (const [, code = ""] of t.markdown.matchAll(/^```[^\n]*\n([\s\S]*?)^```$/gm)) {
    if (!shown.includes(squeeze(code))) problems.push(`${t.url}: the HTML lacks a code block that begins with "${code.trim().split("\n")[0]}"`);
  }
  for (const [, href = ""] of page.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
    if (!href.startsWith("/") && !href.startsWith("#")) continue;
    const [path = "", hash] = href.replaceAll("&amp;", "&").split("#");
    const url = path === "" ? t.url : path.slice(BASE.length) || "/";
    if (path !== "" && !path.startsWith(BASE)) problems.push(`${t.url}: ${href} leaves the site`);
    else if (/\.\w+$/.test(url)) {
      if (!existsSync(join(OUT, url))) problems.push(`${t.url}: ${href} does not exist`);
    } else if (!html.has(url) && planned.has(url)) waiting.add(url);
    else if (!html.has(url)) problems.push(`${t.url}: ${href} does not exist`);
    else if (hash && hash !== "text" && !html.get(url)!.includes(`id="${decodeURIComponent(hash)}"`)) problems.push(`${t.url}: ${href} has no such heading`);
  }
}
for (const url of waiting) console.warn(`warning: ${url} is linked, but not written yet (data/planned.txt)`);
for (const p of new Set(problems)) console.error(`error: ${p}`);
if (problems.length > 0) process.exit(1);
console.log(`published: ${texts.length} pages, revision ${revision}`);
