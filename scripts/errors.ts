// Writes a page for each code of the compiler: content/compiler/errors/CODE.mdx, and the list of them. Title and explanation come from
// the table of the released compiler, the wrong and the right program from data/errors/CODE.md when there is one.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTENT, ROOT } from "../src/build/content.ts";

const ENTRY = /DiagnosticInfo \{ code: ("(?:[^"\\]|\\.)*"), ?severity: (\d), title: ("(?:[^"\\]|\\.)*"), explanation: ("(?:[^"\\]|\\.)*")/g;

const prose = (text: string) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/[<{*_[\]~]/g, (c) => `\\${c}`)))
    .join("");

export async function writeErrors(version: string) {
  const address = `https://raw.githubusercontent.com/hasirciogluhq/xlc/${version}/src/util/diagnostics.xl`;
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address}: status ${answer.status}`);
  const all = [...(await answer.text()).matchAll(ENTRY)].map((m) => ({
    code: JSON.parse(m[1]!) as string,
    error: m[2] === "1",
    title: JSON.parse(m[3]!) as string,
    explanation: JSON.parse(m[4]!) as string,
  }));
  if (all.length < 100) throw new Error(`only ${all.length} codes were read from ${address}: its form has changed`);

  for (const { code, error, title, explanation } of all) {
    const example = join(ROOT, "data/errors", `${code}.md`);
    const front = `---\ntitle: ${JSON.stringify(`${code}: ${title}`)}\ndescription: ${JSON.stringify(`The ${error ? "error" : "warning"} ${code} of the xlang compiler: ${title}.`)}\ngenerated: true\n---\n`;
    const parts = [
      front,
      "## What it means\n",
      `${prose(explanation)}\n`,
      ...(existsSync(example) ? [readFileSync(example, "utf8")] : []),
      `## In the terminal\n\n\`xlc --explain ${code}\` prints this explanation. ${error ? "An error stops the build and cannot be silenced." : `A warning does not stop the build. \`@allow(${code})\` in front of a declaration or \`--allow ${code}\` silences it, \`--deny ${code}\` makes it an error.`}\n`,
      "All codes: [error codes](/compiler/errors/).\n",
    ];
    await Bun.write(join(CONTENT, "compiler/errors", `${code}.mdx`), parts.join("\n"));
  }

  const rows = (error: boolean) =>
    all
      .filter((d) => d.error === error)
      .map((d) => `| [${d.code}](/compiler/errors/${d.code}/) | ${prose(d.title).replaceAll("|", "\\|")} |`)
      .join("\n");
  await Bun.write(
    join(CONTENT, "compiler/errors/index.mdx"),
    `---
title: Error codes
description: Every error and warning of the compiler, what it means and how to repair the program.
generated: true
---

Each message of the compiler carries a code. An error, \`E\`, stops the build. A warning, \`W\`, does not. \`xlc --explain CODE\` prints the text of a code in the terminal.

\`\`\`text
main.xl:9:13: error[E0780]: use of moved value \`a\`
\`\`\`

## Errors

| Code | Meaning |
| --- | --- |
${rows(true)}

## Warnings

| Code | Meaning |
| --- | --- |
${rows(false)}
`,
  );
  console.log(`error codes: ${all.length}`);
}
