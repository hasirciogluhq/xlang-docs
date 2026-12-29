// The compiled pages of content/, each loaded when it is opened.
import type { MDXComponents } from "mdx/types";
import type { ComponentType } from "react";
import type { Heading } from "../build/mdx.ts";

export type Text = { default: ComponentType<{ components: MDXComponents }>; toc: Heading[] };

const files = import.meta.glob<Text>("../../content/**/*.mdx");
const loaded = new Map<string, Promise<Text>>();

/** `file` is the path below content/. The same promise each time, so that `use` can read it. */
export function loadText(file: string): Promise<Text> {
  let text = loaded.get(file);
  if (!text) {
    const load = files[`../../content/${file}`];
    if (!load) throw new Error(`no page content/${file}`);
    text = load();
    loaded.set(file, text);
  }
  return text;
}
