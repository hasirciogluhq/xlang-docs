# xlang-docs: rules for agents

The documentation of xlang, published at https://hasirciogluhq.github.io/xlang-docs/ . Repository content is English, user chat is Turkish. The layout is in README.md, how a page is written in CONTRIBUTING.md; both hold for agents.

## Rules

- The pages describe the newest **released** xlc, xl-std, xl and packages, not their main branches. Try a claim before it is written: run the example, run the command.
- A page MUST be clear to the weakest AI that reads only this page: whole programs, one name per concept, one rule per line, no "as seen above".
- When xlang changes, the old form is removed without a note about it. No redirects and no legacy pages.
- Everything on the site MUST be in the HTML without JavaScript and in the Markdown file of the page. A new component goes into `src/components/mdx.tsx` and `scripts/markdown.ts`.
- `/search-index.json`, `/llms.txt`, `/xlang.md`, `/revision.txt` and the `.md` addresses are read by `xl docs`, `xl mcp` and other tools. A change of the form of the index is a new `version`.
- Generated pages are changed in their generator (`scripts/api.ts`, `scripts/errors.ts`) or in the source they are read from.

## Checks

- `bun run examples PART` for the pages you changed, `bun run generate && bun run build && bun run types` before a commit.
- `dev` and `build` need the output of `bun run generate`.

## Git

- Commits are Conventional Commits on `main`. No `Co-Authored-By`, no AI attribution. Published history is not rewritten.
- Files are changed with the Read, Edit and Write tools.
