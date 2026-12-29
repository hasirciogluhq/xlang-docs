// Compiles and runs every xlang block of content/ (its words: src/build/fences.ts) with the newest released compiler, and compares what it
// prints with the ```output block after it.
//
//   bun run examples [PART OF A FILE NAME...]
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import type { Code, Root } from "mdast";
import { parseFence } from "../src/build/fences.ts";
import { CONTENT, ROOT, splitFrontmatter } from "../src/build/content.ts";
import packages from "../data/packages.json";
import { parsePage } from "./markdown.ts";
import { clonePackages, toolchain } from "./toolchain.ts";

type Example = { page: string; line: number; code: string; words: Record<string, string | true>; title?: string; output?: string; files: { name: string; code: string }[] };

const only = process.argv.slice(2);
const pages = readdirSync(CONTENT, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".mdx") && !/\.tr\.mdx$/.test(f) && !f.includes("reference"))
  .filter((f) => only.length === 0 || only.some((o) => f.includes(o)))
  .sort();

function codesOf(tree: Root): { node: Code; next?: Code }[] {
  const out: { node: Code; next?: Code }[] = [];
  const walk = (children: Root["children"]) => {
    for (const [i, node] of children.entries()) {
      const next = children[i + 1];
      if (node.type === "code") out.push({ node, next: next?.type === "code" ? next : undefined });
      else if ("children" in node) walk(node.children as Root["children"]);
    }
  };
  walk(tree.children);
  return out;
}

const examples: Example[] = [];
let fragments = 0;
for (const page of pages) {
  const text = readFileSync(join(CONTENT, page), "utf8");
  const { body } = splitFrontmatter(text);
  const skipped = text.slice(0, text.length - body.length).split("\n").length - 1;
  const files: Example["files"] = [];
  for (const { node, next } of codesOf(parsePage(body))) {
    const { title, words } = parseFence(node.meta);
    // A file the programs below it on the page import, or read.
    if (words.file && title) {
      files.push({ name: title, code: node.value });
      continue;
    }
    if (node.lang !== "xlang" || words.signature) continue;
    if (words.fragment) {
      fragments++;
      continue;
    }
    const output = next?.lang === "output" && !parseFence(next.meta).words.sample ? next.value : undefined;
    if (next?.lang === "output" && output === undefined) words.sampled = true;
    examples.push({ page, line: (node.position?.start.line ?? 0) + skipped, code: node.value, words, title, output, files: [...files] });
  }
}

const tools = await toolchain();
const named = new Set(examples.flatMap((e) => [...e.code.matchAll(/"(github\.com\/[\w.-]+\/[\w.-]+)/g)].map((m) => m[1]!)));
const sources = clonePackages(
  [...named].map((id) => {
    const it = packages.find((p) => p.id === id);
    if (!it) throw new Error(`an example imports ${id}, which the registry does not have`);
    return { id, version: it.latest };
  }),
);
const packageFlags = [...sources.values()].flatMap((s) => ["-M", `${s.id}=${s.root}`]);

const TIME_LIMIT = 30_000;
async function run(command: string[], cwd: string) {
  const child = Bun.spawn(command, { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore", env: { ...process.env, NO_COLOR: "1" } });
  const timer = setTimeout(() => child.kill("SIGKILL"), TIME_LIMIT);
  const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  clearTimeout(timer);
  return { stdout, stderr, code };
}

/** What is wrong with the example, or nothing. */
async function check({ code, words, title, output, files }: Example, dir: string): Promise<string | undefined> {
  for (const f of files) {
    mkdirSync(dirname(join(dir, f.name)), { recursive: true });
    await Bun.write(join(dir, f.name), f.code);
  }
  const source = join(dir, title?.endsWith(".xl") ? title : "main.xl");
  await Bun.write(source, code);
  const target = typeof words.target === "string" ? words.target : undefined;
  const bare = words.nostd === true || target?.includes("none");
  const flags = [...(bare ? [] : tools.flags), ...(code.includes("github.com/") ? packageFlags : []), ...(target ? ["--target", target] : [])];

  if (words.verify) {
    const { code: status, stderr, stdout } = await run([tools.xlc, "--verify", source, ...flags], dir);
    return status === 0 ? undefined : `--verify: ${stderr}${stdout}`;
  }
  if (words.fails) {
    const { code: status, stderr } = await run([tools.xlc, source, ...flags, ...(words.module || target ? ["--emit", "obj"] : []), "-o", join(dir, "program")], dir);
    if (status === 0) return "it compiles, but the page says that it does not";
    return words.fails === true || stderr.includes(`error[${words.fails}]`) ? undefined : `expected ${words.fails}, got:\n${stderr}`;
  }
  if (words.test) {
    const built = await run([tools.xlc, "--test", source, ...flags, "-o", join(dir, "program")], dir);
    if (built.code !== 0) return built.stderr;
    const tested = await run([join(dir, "program")], dir);
    return tested.code === 0 ? undefined : `its tests failed:\n${tested.stdout}${tested.stderr}`;
  }
  const kind = words.module || target ? ["--emit", "obj"] : [];
  const built = await run([tools.xlc, source, ...flags, ...kind, "-o", join(dir, "program")], dir);
  if (built.code !== 0) return built.stderr;
  if (/warning\[/.test(built.stderr) && !words.warns) return `the compiler warns:\n${built.stderr}`;
  if (words.module || words.norun || target) return undefined;

  const ran = await run([join(dir, "program")], dir);
  const wanted = Number(words.exit ?? 0);
  if (ran.code !== wanted) return `it exits with ${ran.code} and not with ${wanted}:\n${ran.stdout}${ran.stderr}`;
  const printed = words.exit ? ran.stdout + ran.stderr : ran.stdout;
  if (output !== undefined && ran.stdout.trimEnd() !== output.trimEnd() && printed.trimEnd() !== output.trimEnd()) return `it prints:\n${printed}\nthe page says:\n${output}`;
  if (output === undefined && !words.sampled && ran.stdout.trim() !== "") return `it prints something, but no output block follows it:\n${ran.stdout}`;
  return undefined;
}

const work = mkdtempSync(join(tmpdir(), "xlang-docs-"));
let failed = 0;
let next = 0;
await Promise.all(
  Array.from({ length: Math.max(2, Math.floor(availableParallelism() / 2)) }, async () => {
    for (let i = next++; i < examples.length; i = next++) {
      const example = examples[i]!;
      const dir = join(work, String(i));
      mkdirSync(dir);
      const problem = await check(example, dir);
      rmSync(dir, { recursive: true, force: true });
      if (!problem) continue;
      failed++;
      console.error(`\ncontent/${example.page}:${example.line}: ${problem.trim().replaceAll(`${dir}/`, "")}`);
    }
  }),
);
rmSync(work, { recursive: true, force: true });
console.log(`\n${examples.length} examples, ${failed} wrong, ${fragments} fragments not checked (xlc ${tools.xlcVersion}, xl-std ${tools.stdVersion}, ${relative(ROOT, CONTENT)}: ${pages.length} pages)`);
process.exit(failed > 0 ? 1 : 0);
