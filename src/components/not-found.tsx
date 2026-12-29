import { Link } from "@tanstack/react-router";
import { say } from "../lib/nav";
import { LOCALES } from "../site";

export function NotFound() {
  const locale = LOCALES[0];
  return (
    <main id="text" className="mx-auto max-w-xl px-6 py-24">
      <h1 className="text-3xl font-bold tracking-tight">{say(locale, "notFound")}</h1>
      <p className="mt-3 text-soft">{say(locale, "notFoundHelp")}</p>
      <Link to="/" data-slot="button" className="mt-6">
        {say(locale, "toStart")}
      </Link>
    </main>
  );
}
