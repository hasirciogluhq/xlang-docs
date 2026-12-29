// How a page of content/ becomes a component: GitHub Markdown, anchors on headings, the list of headings as `toc`, colored code.
import { readFileSync } from "node:fs";
import mdx from "@mdx-js/rollup";
import rehypeShiki from "@shikijs/rehype";
import { valueToEstree } from "estree-util-value-to-estree";
import type { Root } from "hast";
import { toString } from "hast-util-to-string";
import rehypeSlug from "rehype-slug";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import type { LanguageRegistration, ShikiTransformer } from "shiki";
import { define } from "unist-util-mdx-define";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";
import { badgeOf, parseFence } from "./fences.ts";

export type Heading = { depth: number; title: string; id: string };

const xlang: LanguageRegistration = {
  ...JSON.parse(readFileSync(new URL("../grammar/xlang.tmLanguage.json", import.meta.url), "utf8")),
  name: "xlang",
  aliases: ["xl"],
};

/** Hands the title and the badge of a block to the component of `pre`. */
const describeBlock: ShikiTransformer = {
  name: "describe-block",
  pre(node) {
    const { lang } = this.options;
    const fence = parseFence(this.options.meta?.__raw);
    const badge = badgeOf(lang, fence);
    node.properties["data-lang"] = lang;
    if (fence.title) node.properties["data-title"] = fence.title;
    if (badge) node.properties["data-badge"] = badge;
    if (fence.words.fails) node.properties["data-wrong"] = "";
  },
};

function exportToc() {
  return (tree: Root, file: VFile) => {
    const toc: Heading[] = [];
    visit(tree, "element", (node) => {
      const depth = /^h([23])$/.exec(node.tagName)?.[1];
      if (depth) toc.push({ depth: Number(depth), title: toString(node), id: String(node.properties.id) });
    });
    define(tree, file, { toc: valueToEstree(toc) });
  };
}

export const mdxPlugin = () => ({
  ...mdx({
    remarkPlugins: [remarkFrontmatter, remarkGfm],
    rehypePlugins: [
      rehypeSlug,
      exportToc,
      [
        rehypeShiki,
        {
          themes: { light: "github-light", dark: "github-dark-default" },
          defaultColor: false,
          langs: [xlang, "bash", "c", "cpp", "rust", "go", "zig", "typescript", "python", "json", "toml", "yaml", "powershell", "asm", "http", "html"],
          langAlias: { output: "text", ebnf: "text" },
          defaultLanguage: "text",
          transformers: [describeBlock],
        },
      ],
    ],
  }),
  enforce: "pre" as const,
});
