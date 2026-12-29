// Turns the MDX of a page into plain Markdown and plain text. Each component of src/components/mdx.tsx has its form here.
import { toString } from "mdast-util-to-string";
import type { Parent, Root, RootContent } from "mdast";
import GithubSlugger from "github-slugger";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import packages from "../data/packages.json";
import { parseFence } from "../src/build/fences.ts";
import { markdownUrl } from "../src/lib/address.ts";
import { BASE, ORIGIN, REGISTRY, TABS } from "../src/site.ts";

const reader = unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm).use(remarkMdx);
const plainReader = unified().use(remarkParse).use(remarkGfm);
const writer = unified()
  .use(remarkGfm, { tablePipeAlign: false })
  .use(remarkStringify, { bullet: "-", fences: true, rule: "-", listItemIndent: "one" });

type Element = Parent & { type: "mdxJsxFlowElement" | "mdxJsxTextElement"; name: string | null; attributes: { type: string; name: string; value?: unknown }[] };

const attribute = (node: Element, name: string) => {
  const value = node.attributes.find((a) => a.name === name)?.value;
  return typeof value === "string" ? value : undefined;
};
const text = (value: string): RootContent => ({ type: "paragraph", children: [{ type: "text", value }] });
const strong = (value: string): RootContent => ({ type: "paragraph", children: [{ type: "strong", children: [{ type: "text", value }] }] });

/** Whole address of a page: the Markdown one, so that a reader without a browser stays in Markdown. */
export function fullUrl(href: string): string {
  if (!href.startsWith("/")) return href;
  const [path = "", hash] = href.split("#");
  const file = /\.\w+$/.test(path) ? path : markdownUrl(path.endsWith("/") ? path : `${path}/`);
  return `${ORIGIN}${BASE}${file}${hash ? `#${hash}` : ""}`;
}

export const parsePage = (source: string) => reader.parse(source) as Root;

function plainElement(node: Element, where: string): RootContent[] {
  const inside = () => node.children.flatMap((c) => plainNode(c as RootContent, where));
  switch (node.name) {
    case "Callout": {
      const title = attribute(node, "title") ?? { info: "Note", tip: "Tip", warning: "Warning" }[attribute(node, "kind") ?? "info"]!;
      return [{ type: "blockquote", children: [strong(title), ...inside()] as never }];
    }
    case "Cards":
      return [{ type: "list", spread: false, children: inside() as never }];
    case "Card": {
      const link = { type: "link", url: fullUrl(attribute(node, "href")!), children: [{ type: "text", value: attribute(node, "title")! }] };
      return [{ type: "listItem", spread: false, children: [{ type: "paragraph", children: [link, { type: "text", value: `: ${toString(node)}` }] }] } as never];
    }
    case "Tabs":
      return inside();
    case "Tab":
      return [strong(attribute(node, "title")!), ...inside()];
    case "Package": {
      const it = packages.find((p) => p.name === attribute(node, "name"));
      if (!it) throw new Error(`${where}: the registry has no package ${attribute(node, "name")}`);
      return [
        text(`Package ${it.id}, version ${it.latest}, license ${it.license}. Registry: ${REGISTRY}/${it.id} Source: https://${it.id}`),
        { type: "code", lang: "bash", value: `xl pkg install ${it.id}` },
      ];
    }
    case "PackageList": {
      const rows = packages.map((p) => {
        const tab = TABS.find((t) => t.package === p.name);
        return `| [${p.name}](${tab ? fullUrl(`/${tab.dir}/`) : `${REGISTRY}/${p.id}`}) | ${p.latest} | ${p.description.replaceAll("|", "\\|")} |`;
      });
      return (plainReader.parse(["| Package | Version | What it does |", "| --- | --- | --- |", ...rows].join("\n")) as Root).children;
    }
    default:
      throw new Error(`${where}: scripts/markdown.ts does not know <${node.name}>`);
  }
}

function plainNode(node: RootContent, where: string): RootContent[] {
  if (node.type === ("mdxjsEsm" as never) || node.type === "yaml") return [];
  if (node.type === ("mdxJsxFlowElement" as never) || node.type === ("mdxJsxTextElement" as never)) return plainElement(node as never, where);
  if ("children" in node) return [{ ...node, children: (node.children as RootContent[]).flatMap((c) => plainNode(c, where)) } as RootContent];
  return [node];
}

/** The page as Markdown without JSX, its links whole. */
export function toMarkdown(source: string, where: string): string {
  const tree = parsePage(source);
  const root: Root = { type: "root", children: tree.children.flatMap((n) => plainNode(n, where)) };
  visit(root, (node) => {
    if (node.type === "link") node.url = fullUrl(node.url);
    if (node.type === "code" && node.lang) {
      const { title, words } = parseFence(node.meta);
      const notes = [title, words.fragment && "fragment", words.fails && `does not compile${words.fails === true ? "" : `: ${words.fails}`}`].filter(Boolean);
      node.meta = notes.length > 0 ? `(${notes.join(", ")})` : null;
      if (node.lang === "output") {
        node.lang = "text";
        node.meta = "(output)";
      }
    }
  });
  return writer.stringify(root);
}

export type TextSection = { id: string; heading: string; text: string };

/** The page as plain text by heading, for the search. Code is left out, except the code words within a sentence. */
export function toSections(source: string, where: string): TextSection[] {
  const slugger = new GithubSlugger();
  const root: Root = { type: "root", children: parsePage(source).children.flatMap((n) => plainNode(n, where)) };
  const sections: TextSection[] = [{ id: "", heading: "", text: "" }];
  for (const node of root.children) {
    if (node.type === "heading") {
      const heading = toString(node);
      const id = slugger.slug(heading);
      if (node.depth <= 3) sections.push({ id, heading, text: "" });
      continue;
    }
    if (node.type === "code") continue;
    const parts: string[] = [];
    visit(node, (n) => {
      if (n.type === "text" || n.type === "inlineCode") parts.push(n.value);
      if (n.type === "tableCell" || n.type === "paragraph" || n.type === "code") {
        parts.push(" ");
        if (n.type === "code") return "skip";
      }
    });
    const at = sections.at(-1)!;
    at.text = `${at.text} ${parts.join("")}`.replace(/\s+/g, " ").trim();
  }
  return sections;
}
