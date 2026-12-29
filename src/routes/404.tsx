// GitHub Pages serves this page for every address that does not exist (scripts/publish.ts puts it at /404.html).
import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "../components/not-found";

export const Route = createFileRoute("/404")({
  head: () => ({ meta: [{ title: "Not found · xlang" }, { name: "robots", content: "noindex" }] }),
  component: NotFound,
});
