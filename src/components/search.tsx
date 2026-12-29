// Search over /search-index.json, which is loaded when the window opens the first time.
import { useNavigate } from "@tanstack/react-router";
import { Command, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { useEffect, useState } from "react";
import { say } from "../lib/nav";
import { type Hit, loadSearch, type SearchFn } from "../lib/search";
import type { Locale } from "../site";
import { Icon } from "./icon";

export function Search({ locale }: { locale: Locale }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchFn>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input, textarea, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (open && !search) loadSearch(locale).then((f) => setSearch(() => f));
  }, [open, search, locale]);

  const hits: Hit[] = search && query.trim() ? search(query) : [];
  const go = (url: string | null) => {
    if (!url) return;
    setOpen(false);
    if (url.startsWith("https:")) location.href = url;
    else {
      const [to = "/", hash] = url.split("#");
      navigate({ to, hash });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="search-button" aria-label={say(locale, "search")}>
        <Icon name="search" />
        <span>{say(locale, "search")}</span>
        <kbd>⌘K</kbd>
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="search-window">
        <DialogTitle className="sr-only">{say(locale, "search")}</DialogTitle>
        <Command filter={false} query={query} onQueryChange={(q) => setQuery(q)} onAction={(value) => go(value)} autoHighlight>
          <div className="search-field">
            <Icon name="search" className="size-5" />
            <CommandInput aria-label={say(locale, "search")} placeholder={say(locale, "search")} />
          </div>
          <CommandList>
            {hits.map((h) => (
              <CommandItem key={h.url} value={h.url} label={h.title}>
                <Icon name={h.icon} className="size-5" />
                <span className="hit">
                  <strong>{h.title}</strong>
                  <small>{h.text}</small>
                </span>
                <em>{h.tab}</em>
              </CommandItem>
            ))}
          </CommandList>
          {hits.length === 0 && <p className="search-note">{!query.trim() ? say(locale, "searchHint") : say(locale, search ? "noResults" : "loading")}</p>}
        </Command>
      </DialogContent>
    </Dialog>
  );
}
