# Contributing to xlang-docs

## A page

- `content/language/classes.mdx` is `/language/classes/`. The front matter has a `title` and a `description` of one sentence that says what the reader finds. The page has no `# ` heading.
- The page is named in the `meta.json` of its tab, or the build fails. An empty tab is not shown.
- Links are root-relative with a slash at the end: `/std/strings/`, `/language/classes/#drop`.
- Plain English in short sentences. Facts, numbers and names; no praise.

A page about a part of the syntax has these headings, in this order: what it is for (the text before the first heading), **Form**, **Smallest example**, **A real example**, **Rules** (one per line), **Mistakes** (wrong program, the code of the error, right program), **Related**.

## Code blocks

Every ```` ```xlang ```` block is a whole program, `import` lines and `@entry` included. `bun run examples` compiles it, runs it and compares its output with the ```` ```output ```` block behind it. The words that change this, such as `fragment`, `fails=E0780` or `target=TRIPLE`, are listed in `src/build/fences.ts`.

## Components

`<Callout kind="info|tip|warning" title="">`, `<Cards>` with `<Card title="" href="" icon="">`, `<Tabs>` with `<Tab title="">`, `<Package name="xl-fiber" />`, `<PackageList />`. They need no import. Icon names are in `src/components/icon.tsx`.

## A translation

1. Copy `classes.mdx` to `classes.tr.mdx` beside it and translate the text, `title` and `description` included. Code, links and component names stay.
2. Optional: `meta.tr.json` beside `meta.json` for the menu, `messages/tr.json` for the interface.

The language button appears with the first translated page. A page without a translation shows the English text with a note. `bun run translations tr` lists what is missing or older than its English page.

## Pull requests

Check with `bun run generate && bun run build && bun run types` and `bun run examples`. Commits are [Conventional Commits](https://www.conventionalcommits.org/). Contributions are licensed under the [Apache License 2.0](LICENSE). Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md); vulnerabilities are reported as [SECURITY.md](SECURITY.md) says.
