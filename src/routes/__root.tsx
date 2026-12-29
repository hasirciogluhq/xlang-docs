import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { Header } from "../components/header";
import { findPlace, say } from "../lib/nav";
import { BASE, LOCALES } from "../site";
import styles from "../styles.css?url";

// Runs before the first paint, so that a chosen theme does not flash.
const THEME = `try{const t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch{}`;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#2f86ee" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "icon", href: `${BASE}/logo.svg`, type: "image/svg+xml" },
    ],
    scripts: [{ children: THEME }],
  }),
  component: Root,
});

function Root() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const place = findPlace(path);
  const locale = place?.locale ?? LOCALES[0];
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <a href="#text" className="skip">
          {say(locale, "skip")}
        </a>
        <Header place={place} locale={locale} />
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
