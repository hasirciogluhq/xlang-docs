// The words after the language of a code block, shared by the site, the text files and the example check.
//
//   ```xlang                       a whole program: compiled, run, must exit with 0; an ```output block after it is its stdout
//   ```xlang fragment              a piece of a program, shown with that word, not checked
//   ```xlang signature             a declaration without its body, not checked
//   ```xlang fails=E0780           must be refused with this code (`fails` alone: with any code)
//   ```xlang module                no @entry: is only checked for errors
//   ```xlang norun                 compiled, not run (`exit=N`: run, and exits with N; its output may be on stderr too)
//   ```xlang test                  its @test functions are built and run
//   ```xlang verify                proved with xlc --verify
//   ```xlang warns                 the compiler may warn
//   ```xlang target=TRIPLE         compiled for that target, not run (`nostd`: without the stdlib, as every target without an OS)
//   ```xlang title="main.xl"       a file name above the block
//   ```xlang file title="a.xl"     also written beside the programs below it on the page; any language may have it
//   ```output sample               output that differs from run to run, not compared
export type Fence = { title?: string; words: Record<string, string | true> };

export function parseFence(meta: string | null | undefined): Fence {
  const words: Fence["words"] = {};
  for (const m of (meta ?? "").matchAll(/([\w-]+)(?:=(?:"([^"]*)"|(\S+)))?/g)) words[m[1]!] = m[2] ?? m[3] ?? true;
  const { title, ...rest } = words;
  return { title: typeof title === "string" ? title : undefined, words: rest };
}

/** What a reader has to know about a block before copying it. */
export function badgeOf(lang: string, { words }: Fence): string | undefined {
  if (words.fragment) return "fragment";
  if (words.fails) return words.fails === true ? "does not compile" : `does not compile: ${words.fails}`;
  if (lang === "output") return "output";
  if (typeof words.target === "string") return words.target;
  return undefined;
}
