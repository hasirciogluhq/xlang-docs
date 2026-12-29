// Gives the site the menus and the page list of content/ as the module `virtual:nav`, and refreshes it while editing.
import type { Plugin } from "vite";
import { CONTENT, readNav } from "./content.ts";

const ID = "virtual:nav";

export function navPlugin(): Plugin {
  return {
    name: "xlang-nav",
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load: (id) => (id === `\0${ID}` ? `export default ${JSON.stringify(readNav())}` : undefined),
    configureServer(server) {
      server.watcher.add(CONTENT);
      server.watcher.on("all", (_, path) => {
        if (!path.startsWith(CONTENT)) return;
        for (const env of Object.values(server.environments)) {
          const mod = env.moduleGraph.getModuleById(`\0${ID}`);
          if (mod) env.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}
