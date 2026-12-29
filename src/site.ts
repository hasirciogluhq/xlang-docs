// The map of the site: its pages, their tabs and the folder of content/ behind each tab. Names in other languages: messages/.
export const BASE = "/xlang-docs";
export const ORIGIN = "https://hasirciogluhq.github.io";
export const REGISTRY = "https://xl-packages.hasircioglu.workers.dev";
export const REPOSITORY = "https://github.com/hasirciogluhq/xlang-docs";

/** The first one is the source language; its addresses have no prefix. */
export const LOCALES = ["en", "tr"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", tr: "Türkçe" };

export type Tab = {
  /** The folder below content/, which is also the address. */
  dir: string;
  title: string;
  icon: string;
  /** The repository of a package tab: `xl-fiber`. */
  package?: string;
};
export type Section = { id: string; title: string; tabs: Tab[] };

const pkg = (slug: string, title: string, icon: string, repository: string): Tab => ({
  dir: `packages/${slug}`,
  title,
  icon,
  package: repository,
});

export const SECTIONS: Section[] = [
  {
    id: "docs",
    title: "Docs",
    tabs: [
      { dir: "start", title: "Start", icon: "rocket" },
      { dir: "language", title: "Language", icon: "code" },
      { dir: "compiler", title: "Compiler", icon: "cpu" },
      { dir: "xl", title: "xl", icon: "terminal" },
      { dir: "std", title: "Standard library", icon: "books" },
      pkg("async", "Async", "lightning", "xl-fiber"),
      pkg("http", "HTTP", "globe", "xl-http"),
      pkg("web", "Web", "browser", "xl-web"),
      pkg("fetch", "Fetch", "download", "xl-fetch"),
      pkg("tls", "TLS", "lock", "xl-xls"),
      pkg("window", "Window", "window", "xl-window"),
      pkg("dynamic-loading", "Dynamic loading", "plug", "xl-dl"),
      pkg("postgres", "Postgres", "database", "xl-postgres"),
      pkg("websocket", "WebSocket", "plugs", "xl-ws"),
      pkg("compression", "Compression", "zip", "xl-compress"),
      { dir: "packages", title: "All packages", icon: "squares" },
    ],
  },
  {
    id: "guides",
    title: "Guides",
    tabs: [
      { dir: "guides/build", title: "What can I build", icon: "hammer" },
      { dir: "guides/recipes", title: "Recipes", icon: "pot" },
      { dir: "guides/from", title: "From other languages", icon: "swap" },
      { dir: "guides/c", title: "C", icon: "code" },
      { dir: "guides/cpp", title: "C++", icon: "brackets" },
      { dir: "guides/rust", title: "Rust", icon: "gear" },
      { dir: "guides/windows-drivers", title: "Windows drivers", icon: "drives" },
      { dir: "guides/bare-metal", title: "Bare metal", icon: "stack" },
      { dir: "guides/cortex-m", title: "Cortex-M", icon: "circuit" },
    ],
  },
  {
    id: "registry",
    title: "Registry",
    tabs: [
      { dir: "registry", title: "Find and install", icon: "search" },
      { dir: "registry/publish", title: "Publish", icon: "package" },
      { dir: "registry/names", title: "Short names", icon: "tag" },
      { dir: "registry/security", title: "Security", icon: "shield" },
      { dir: "registry/api", title: "API and MCP", icon: "robot" },
    ],
  },
];

export const TABS = SECTIONS.flatMap((s) => s.tabs);

/** The tab a page file belongs to: the one with the longest folder that holds it. */
export function tabOf(file: string): Tab | undefined {
  return TABS.filter((t) => file.startsWith(`${t.dir}/`)).sort((a, b) => b.dir.length - a.dir.length)[0];
}

export const sectionOf = (tab: Tab): Section => SECTIONS.find((s) => s.tabs.includes(tab))!;
