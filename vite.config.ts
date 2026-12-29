import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { readNav } from "./src/build/content.ts";
import { mdxPlugin } from "./src/build/mdx.ts";
import { navPlugin } from "./src/build/nav-plugin.ts";
import { BASE } from "./src/site.ts";

const pages = Object.values(readNav().pages).flat();

export default defineConfig({
  base: `${BASE}/`,
  server: { port: 4321 },
  resolve: { tsconfigPaths: true },
  plugins: [
    navPlugin(),
    mdxPlugin(),
    tailwindcss(),
    tanstackStart({
      router: { basepath: BASE },
      prerender: { enabled: true, crawlLinks: false, concurrency: 8, retryCount: 5, retryDelay: 1000 },
      pages: [...pages.map((p) => ({ path: p.url })), { path: "/404/" }],
    }),
    react(),
  ],
});
