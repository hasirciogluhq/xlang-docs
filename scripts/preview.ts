// Serves dist/client as GitHub Pages does: below /xlang-docs, with 404.html for what does not exist.
import { join } from "node:path";
import { ROOT } from "../src/build/content.ts";
import { BASE } from "../src/site.ts";

const OUT = join(ROOT, "dist/client");
const server = Bun.serve({
  port: Number(process.env.PORT ?? 4322),
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith(`${BASE}/`)) return Response.redirect(`${BASE}/`);
    const path = decodeURIComponent(pathname.slice(BASE.length));
    const file = Bun.file(join(OUT, path.endsWith("/") ? `${path}index.html` : path));
    return (await file.exists()) ? new Response(file) : new Response(Bun.file(join(OUT, "404.html")), { status: 404 });
  },
});
console.log(`${server.url.origin}${BASE}/`);
