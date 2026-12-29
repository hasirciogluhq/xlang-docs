// Finds pages, menus and words of the interface by language.
import nav from "virtual:nav";
import type { Group, Page } from "../build/content.ts";
import { LOCALES, type Locale, type Section, SECTIONS, type Tab, TABS } from "../site.ts";

type Messages = typeof import("../../messages/en.json");
const files = import.meta.glob<Messages>("../../messages/*.json", { eager: true, import: "default" });
const messagesOf = (locale: Locale) => files[`../../messages/${locale}.json`];
const english = messagesOf(LOCALES[0])!;

export type Word = keyof Messages["ui"];

export type Place = { locale: Locale; page: Page; tab: Tab; section: Section; menu: Group[]; previous?: Page; next?: Page };

export const locales = nav.locales;
export const pagesOf = (locale: Locale): Page[] => nav.pages[locale] ?? [];

export function say(locale: Locale, word: Word): string {
  return messagesOf(locale)?.ui[word] ?? english.ui[word];
}

/** The name of a tab or a section: messages/LOCALE.json may give one under its folder. */
export function nameOf(locale: Locale, { title, ...it }: Tab | Section): string {
  const names: Record<string, string> = messagesOf(locale)?.tabs ?? {};
  return names["dir" in it ? it.dir : it.id] ?? title;
}

const withSlashes = (path: string) => `/${path.replace(/^\/+|\/+$/g, "")}/`.replace("//", "/");

export function findPlace(path: string): Place | undefined {
  const url = withSlashes(path);
  for (const locale of nav.locales) {
    const pages = pagesOf(locale);
    const at = pages.findIndex((p) => p.url === url);
    const page = pages[at];
    if (!page) continue;
    const tab = TABS.find((t) => t.dir === page.dir)!;
    const near = (i: number) => (pages[i]?.dir === page.dir ? pages[i] : undefined);
    return {
      locale,
      page,
      tab,
      section: SECTIONS.find((s) => s.tabs.includes(tab))!,
      menu: nav.menus[locale]![tab.dir]!,
      previous: near(at - 1),
      next: near(at + 1),
    };
  }
}

/** The first page of a tab, or nothing while the tab has no text. */
export const entryOf = (locale: Locale, tab: Tab): string | undefined => nav.menus[locale]?.[tab.dir]?.[0]?.pages[0]?.url;

/** The same page in another language. */
export function inLocale(page: Page, from: Locale, to: Locale): string {
  const bare = from === LOCALES[0] ? page.url : page.url.slice(from.length + 1);
  return to === LOCALES[0] ? bare : `/${to}${bare}`;
}

/** An address written in a page, in the language of the page. */
export function localize(url: string, locale: Locale): string {
  if (locale === LOCALES[0] || !url.startsWith("/")) return url;
  const [path = "", hash] = url.split("#");
  const own = `/${locale}${path}`;
  return pagesOf(locale).some((p) => p.url === own) ? (hash ? `${own}#${hash}` : own) : url;
}
