// The two rows on top: pages, search and settings; below them the tabs of the page.
import { Link } from "@tanstack/react-router";
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from "@ui-sdk/react/drawer";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { useEffect, useRef, useState } from "react";
import { entryOf, inLocale, locales, nameOf, type Place, say } from "../lib/nav";
import { BASE, type Locale, LOCALE_NAMES, SECTIONS } from "../site";
import { Icon } from "./icon";
import { Search } from "./search";
import { SideMenu } from "./side-menu";

export function Header({ place, locale }: { place?: Place; locale: Locale }) {
  const section = place?.section ?? SECTIONS[0]!;
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-panel">
      <div className="bar">
        <div className="flex items-center gap-5 max-md:gap-2">
          {place && <MobileMenu place={place} />}
          <Link to="/" className="flex items-center gap-2.5 text-lg font-bold text-ink">
            <img src={`${BASE}/logo.svg`} alt="" width="28" height="28" />
            xlang
          </Link>
          <nav aria-label="Site" className="flex gap-0.5 max-lg:hidden">
            <SectionLinks current={section.id} locale={locale} />
          </nav>
        </div>
        <Search locale={locale} />
        <div className="flex items-center justify-end gap-1">
          {place && locales.length > 1 && <Languages place={place} />}
          <a className="tool" href="https://github.com/hasirciogluhq/xlang" aria-label="GitHub">
            <Icon name="github" className="size-5" />
          </a>
          <Theme label={say(locale, "theme")} />
        </div>
      </div>
      <Tabs section={section} current={place?.tab.dir} locale={locale} />
    </header>
  );
}

function SectionLinks({ current, locale }: { current: string; locale: Locale }) {
  return SECTIONS.map((s) => {
    const to = s.tabs.map((t) => entryOf(locale, t)).find(Boolean);
    return (
      to && (
        <Link key={s.id} to={to} className="section-link" data-current={s.id === current || undefined}>
          {nameOf(locale, s)}
        </Link>
      )
    );
  });
}

function Tabs({ section, current, locale }: { section: (typeof SECTIONS)[number]; current?: string; locale: Locale }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current;
    const active = nav?.querySelector<HTMLElement>("[data-current]");
    if (!nav || !active) return;
    const left = active.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + active.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = left - 60;
  }, [current]);

  let packagesBegan = false;
  return (
    <nav ref={row} aria-label={nameOf(locale, section)} className="tabs">
      {section.tabs.map((tab) => {
        const to = entryOf(locale, tab);
        if (!to) return null;
        const first = tab.package !== undefined && !packagesBegan;
        packagesBegan ||= first;
        const on = tab.dir === current;
        return (
          <Link key={tab.dir} to={to} data-current={on || undefined} aria-current={on ? "true" : undefined} data-first-package={first || undefined}>
            <Icon name={tab.icon} />
            {nameOf(locale, tab)}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileMenu({ place }: { place: Place }) {
  const { locale } = place;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [place.page.url]);
  return (
    <Drawer open={open} onOpenChange={setOpen} side="left">
      <DrawerTrigger className="tool lg:hidden" aria-label={say(locale, "menu")}>
        <Icon name="list" className="size-5" />
      </DrawerTrigger>
      <DrawerBackdrop />
      <DrawerContent>
        <div className="flex items-center justify-between px-3 pb-2">
          <DrawerTitle className="font-bold">{nameOf(locale, place.tab)}</DrawerTitle>
          <DrawerClose className="tool" aria-label={say(locale, "close")}>
            <Icon name="close" className="size-5" />
          </DrawerClose>
        </div>
        <nav aria-label="Site" className="mb-3 flex gap-1 border-b border-line px-1 pb-3">
          <SectionLinks current={place.section.id} locale={locale} />
        </nav>
        <SideMenu place={place} />
      </DrawerContent>
    </Drawer>
  );
}

function Languages({ place }: { place: Place }) {
  return (
    <Menu>
      <MenuTrigger className="tool" aria-label={say(place.locale, "language")}>
        <Icon name="translate" className="size-5" />
      </MenuTrigger>
      <MenuContent align="end">
        {locales.map((l) => (
          <MenuItem key={l} value={l} render={<Link to={inLocale(place.page, place.locale, l)} hrefLang={l} />}>
            {LOCALE_NAMES[l]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

function Theme({ label }: { label: string }) {
  const change = () => {
    const root = document.documentElement;
    const now = root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = now === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("theme", next);
  };
  return (
    <button type="button" className="tool" onClick={change} aria-label={label}>
      <Icon name="sun" className="size-5 when-dark" />
      <Icon name="moon" className="size-5 when-light" />
    </button>
  );
}
