# xlang-docs

The documentation of [xlang](https://github.com/hasirciogluhq/xlang): the language, its compiler `xlc`, the tool `xl`, the standard library, the packages and the registry. Published at <https://hasirciogluhq.github.io/xlang-docs/>.

## For programs

Every page is plain text at a fixed address below the site, without JavaScript:

| Address | What |
| --- | --- |
| `/llms.txt` | the list of all pages |
| `/examples/index.txt` | every whole program of the pages, as `NAME.xl` and `NAME.xl.txt` |
| `/llms-full.txt` | all pages in one file; `/language/llms-full.txt` those of a tab |
| `/xlang.md` | the language on one page |
| `/language/classes.md` | a page as Markdown |
| `/search-index.json`, `/revision.txt` | the text by heading, and a hash that changes with it |

## Work on the site

```sh
bun install
bun run generate        # downloads the newest xlc, xl-std and packages; writes the references and error codes
bun run dev             # http://localhost:4321/xlang-docs/
bun run examples        # compiles and runs the examples; `bun run examples classes` those of one page
bun run build           # the static site in dist/client; fails on a broken link or on text that needs JavaScript
bun run preview         # serves dist/client as GitHub Pages does
bun run translations    # pages without a translation, or with an old one
```

## Layout

- `content/`: the pages, as MDX. The path is the address. `meta.json` in the folder of a tab is its menu.
- `src/site.ts`: the pages of the header and their tabs. `messages/`: the words of the interface.
- `src/components/`, `src/styles.css`: the look. TanStack Start, UI SDK, Tailwind, Phosphor icons.
- `src/build/`: how the pages are read and compiled. `scripts/`: the commands above.
- `data/packages.json`: the last known package list. `data/errors/`: the examples of the error codes.

A push to `main` builds and deploys the site (`.github/workflows/pages.yml`); it is also built each day, for new releases of the compiler, the standard library and the packages.

How a page is written and translated: [CONTRIBUTING.md](CONTRIBUTING.md). Security: [SECURITY.md](SECURITY.md). Licensed under the [Apache License 2.0](LICENSE).
