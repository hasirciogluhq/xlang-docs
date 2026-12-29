import MiniSearch from "minisearch";
import packages from "../../data/packages.json";
import { BASE, LOCALES, type Locale, REGISTRY, TABS } from "../site";

/** The form of /search-index.json, which `xl docs` reads too: a change here is a new `version`. */
export type SearchIndex = {
  version: 1;
  /** Changes when any text does; /revision.txt holds it alone. */
  revision: string;
  site: string;
  pages: {
    url: string;
    markdown: string;
    locale: Locale;
    tab: string;
    title: string;
    description: string;
    sections: { id: string; heading: string; text: string }[];
  }[];
};
export type Hit = { url: string; title: string; text: string; tab: string; icon: string };
export type SearchFn = (query: string) => Hit[];

/** Lower case without accents: "Sınıflar" is found by "siniflar". */
const plain = (word: string) =>
  word
    .toLowerCase()
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/** Turkish puts its endings behind the word, so a long word is also found by its first letters. */
const terms = (word: string, locale: Locale) => {
  const w = plain(word);
  return locale === "tr" && w.length > 6 ? w.slice(0, Math.max(5, Math.ceil(w.length * 0.6))) : w;
};

export async function loadSearch(locale: Locale): Promise<SearchFn> {
  const answer = await fetch(`${BASE}/search-index.json`);
  if (!answer.ok) throw new Error(`search-index.json: ${answer.status}`);
  const index: SearchIndex = await answer.json();

  const has = index.pages.some((p) => p.locale === locale);
  const engine = new MiniSearch<Hit & { id: string; page: string; body: string }>({
    fields: ["title", "page", "body"],
    storeFields: ["url", "title", "text", "tab", "icon"],
    processTerm: (t) => terms(t, locale),
    // A code such as E0780 and a name such as `powerOf` stay whole.
    tokenize: (text) => text.split(/[^\p{L}\p{N}_#+]+/u).filter(Boolean),
    searchOptions: { boost: { title: 4, page: 2 }, prefix: true, fuzzy: (t) => (t.length > 4 ? 0.2 : false), combineWith: "AND" },
  });
  for (const page of index.pages) {
    if (page.locale !== (has ? locale : LOCALES[0])) continue;
    const icon = TABS.find((t) => t.title === page.tab)?.icon ?? "book";
    for (const s of page.sections) {
      const url = s.id ? `${page.url}#${s.id}` : page.url;
      const title = s.heading || page.title;
      const text = s.id ? page.title : page.description;
      engine.add({ id: url, url, title, page: page.title, text, body: s.text, tab: page.tab, icon });
    }
  }
  for (const p of packages) {
    const tab = TABS.find((t) => t.package === p.name);
    engine.add({
      id: p.id,
      url: tab ? `/${tab.dir}/` : `${REGISTRY}/${p.id}`,
      title: p.name,
      page: "",
      text: p.description,
      body: `${p.description} ${p.keywords.join(" ")}`,
      tab: "Package",
      icon: tab?.icon ?? "package",
    });
  }

  return (query) => {
    const seen = new Set<string>();
    const hits: Hit[] = [];
    for (const r of engine.search(query)) {
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      hits.push(r as unknown as Hit);
      if (hits.length === 20) break;
    }
    return hits;
  };
}
