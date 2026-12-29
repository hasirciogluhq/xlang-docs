// A page of content/: menu on the left, text in the middle, its headings on the right.
import { Link, notFound } from "@tanstack/react-router";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { createContext, Suspense, use, useEffect, useMemo, useState } from "react";
import type { Heading } from "../build/mdx.ts";
import { markdownUrl } from "../lib/address";
import { findPlace, inLocale, locales, nameOf, type Place, say } from "../lib/nav";
import { loadText } from "../lib/texts";
import { BASE, type Locale, LOCALES, ORIGIN, REPOSITORY } from "../site";
import { Icon } from "./icon";
import { mdxComponents } from "./mdx";
import { SideMenu } from "./side-menu";

export const LocaleContext = createContext<Locale>(LOCALES[0]);

function PageText({ place }: { place: Place }) {
  const { toc, default: Text } = use(loadText(place.page.file));
  return (
    <>
      <main id="text" className="text">
        <Crumbs place={place} />
        <h1>{place.page.title}</h1>
        <p className="lead">{place.page.description}</p>
        {!place.page.translated && (
          <div className="callout" data-kind="info">
            <Icon name="translate" className="size-5" />
            <div>{say(place.locale, "untranslated")}</div>
          </div>
        )}
        <article className="prose">
          <Text components={mdxComponents} />
        </article>
        <PageFooter place={place} />
      </main>
      <Contents headings={toc} label={say(place.locale, "onThisPage")} />
    </>
  );
}

export async function loadPlace(path: string): Promise<string> {
  const place = findPlace(path);
  if (!place) throw notFound();
  await loadText(place.page.file);
  return place.page.url;
}

export function headOf(url: string | undefined) {
  const place = url === undefined ? undefined : findPlace(url);
  if (!place) return {};
  const { page, locale } = place;
  const address = (u: string) => `${ORIGIN}${BASE}${u}`;
  const title = page.url === "/" ? "xlang documentation" : `${page.title} · xlang`;
  return {
    meta: [
      { title },
      { name: "description", content: page.description },
      { property: "og:title", content: title },
      { property: "og:description", content: page.description },
      { property: "og:url", content: address(page.url) },
      { property: "og:type", content: "article" },
    ],
    links: [
      { rel: "canonical", href: address(page.translated ? page.url : inLocale(page, locale, LOCALES[0])) },
      { rel: "alternate", type: "text/markdown", href: address(markdownUrl(page.url)) },
      ...(locales.length > 1 ? locales.map((l) => ({ rel: "alternate", hrefLang: l, href: address(inLocale(page, locale, l)) })) : []),
    ],
  };
}

export function DocPage({ url }: { url: string }) {
  const place = findPlace(url)!;
  return (
    <LocaleContext value={place.locale}>
      <div className="page">
        <aside className="side">
          <SideMenu place={place} />
        </aside>
        <Suspense>
          <PageText place={place} key={place.page.url} />
        </Suspense>
      </div>
    </LocaleContext>
  );
}

export const useLocale = () => use(LocaleContext);

function Crumbs({ place }: { place: Place }) {
  const { locale, page, section, tab } = place;
  return (
    <div className="crumbs">
      <span>
        {nameOf(locale, section)} / {nameOf(locale, tab)}
      </span>
      <PageMenu place={place} key={page.url} />
    </div>
  );
}

function PageMenu({ place: { page, locale } }: { place: Place }) {
  const [copied, setCopied] = useState(false);
  const file = markdownUrl(page.url);
  const ask = `Read ${ORIGIN}${BASE}${file} and answer my questions about it.`;
  const copy = async () => {
    const answer = await fetch(`${BASE}${file}`);
    if (!answer.ok) return;
    await navigator.clipboard.writeText(await answer.text());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <span className="page-menu">
      <button type="button" onClick={copy}>
        <Icon name={copied ? "check" : "copy"} className="size-4" />
        {say(locale, copied ? "copied" : "copyPage")}
      </button>
      <Menu>
        <MenuTrigger aria-label={say(locale, "viewMarkdown")}>
          <Icon name="robot" className="size-4" />
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem value="markdown" render={<a href={`${BASE}${file}`} />}>
            {say(locale, "viewMarkdown")}
          </MenuItem>
          <MenuItem value="claude" render={<a href={`https://claude.ai/new?q=${encodeURIComponent(ask)}`} />}>
            {say(locale, "openInClaude")}
          </MenuItem>
          <MenuItem value="chatgpt" render={<a href={`https://chatgpt.com/?q=${encodeURIComponent(ask)}`} />}>
            {say(locale, "openInChatGPT")}
          </MenuItem>
        </MenuContent>
      </Menu>
    </span>
  );
}

function PageFooter({ place: { page, previous, next, locale } }: { place: Place }) {
  return (
    <footer className="page-footer">
      <nav aria-label="Pages">
        {previous && (
          <Link to={previous.url}>
            <small>{say(locale, "previous")}</small>
            {previous.title}
          </Link>
        )}
        {next && (
          <Link to={next.url} className="next">
            <small>{say(locale, "next")}</small>
            {next.title}
          </Link>
        )}
      </nav>
      <p>
        <a href={`${BASE}${markdownUrl(page.url)}`}>{say(locale, "viewMarkdown")}</a>
        {!page.generated && <a href={`${REPOSITORY}/edit/main/content/${page.file}`}>{say(locale, "editPage")}</a>}
        <a href={`${BASE}/llms.txt`}>llms.txt</a>
      </p>
      <p>{say(locale, "footer")}</p>
    </footer>
  );
}

function Contents({ headings: all, label }: { headings: Heading[]; label: string }) {
  // A reference has hundreds of names: there only the modules are listed.
  const headings = useMemo(() => (all.length > 60 ? all.filter((h) => h.depth === 2) : all), [all]);
  const active = useActiveHeading(headings);
  if (headings.length === 0) return null;
  return (
    <aside className="outline">
      <p>{label}</p>
      <ul>
        {headings.map((h) => (
          <li key={h.id}>
            <a href={`#${h.id}`} data-depth={h.depth} aria-current={h.id === active ? "true" : undefined}>
              {h.title}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** The last heading that is above the upper part of the window. */
function useActiveHeading(headings: Heading[]): string | undefined {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const find = () => {
      let last: string | undefined;
      for (const { id } of headings) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top < 180) last = id;
      }
      setActive(last ?? headings[0]?.id);
    };
    find();
    addEventListener("scroll", find, { passive: true });
    return () => removeEventListener("scroll", find);
  }, [headings]);
  return active;
}
