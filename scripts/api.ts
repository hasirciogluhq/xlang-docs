// Writes the reference pages: what a module of the stdlib or of a package exports, with its signatures and its `///` comments,
// read from the released source.
//
// The sources are formatted by `xl fmt`, so a declaration begins in column 0, a member in column 4, and a body that spans lines ends
// with `}` in the column it began in. That is all this reader relies on.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

type Member = { signature: string; doc: string[] };
type Declaration = { kind: string; name: string; signature: string; doc: string[]; members: Member[] };
type Module = { file: string; about: string[]; declarations: Declaration[] };
/** A module that a reader can reach: `prefix` is set when its names stand behind one, as in `process.run`. */
type Reached = { file: string; prefix?: string; only?: Set<string> };

const DECLARATION = /^((?:@[\w]+(?:\([^)]*\))? )*)export (fn|class|struct|enum|interface|type|const|define|global|macro)\s+(&|[^\s(<:={]+)/;

function resolve(from: string, spec: string): string | undefined {
  const base = join(dirname(from), spec);
  return [`${base}.xl`, join(base, "index.xl")].find(existsSync);
}

/** Every module whose names `index` passes on. Both sides of an `#if` count: the reference names what any target has. */
function reach(index: string, seen = new Set<string>()): Reached[] {
  if (seen.has(index)) return [];
  seen.add(index);
  const out: Reached[] = [{ file: index }];
  for (const line of readFileSync(index, "utf8").split("\n")) {
    const all = /^export \* (?:as (\w+) )?from "([^"]+)"/.exec(line);
    const some = /^export \{([^}]*)\} from "([^"]+)"/.exec(line);
    const spec = all?.[2] ?? some?.[2];
    const file = spec && resolve(index, spec);
    if (!file) continue;
    if (some) out.push({ file, only: new Set(some[1]!.split(",").map((n) => n.trim().split(" as ")[0]!)) });
    else out.push(...reach(file, seen).map((r) => (all![1] ? { ...r, prefix: all![1] } : r)));
  }
  return out;
}

/** The text of a declaration up to its body, over as many lines as its brackets need. */
function headOf(lines: string[], at: number): string {
  let text = "";
  let depth = 0;
  for (let i = at; i < lines.length && i < at + 30; i++) {
    for (const c of `${lines[i]!.trim()}\n`) {
      if (c === "{" && depth === 0) return text.trim();
      if (c === "(" || c === "[" || c === "<") depth++;
      if (c === ")" || c === "]" || (c === ">" && !text.endsWith("-") && !text.endsWith("="))) depth--;
      if (c === "\n") {
        if (depth <= 0) return text.trim();
        text += " ";
      } else text += c;
    }
  }
  return text.trim();
}

const endOf = (lines: string[], at: number, indent: string) => {
  const opens = /\{\s*(\/\/.*)?$/.test(lines[at]!) || !/[}]\s*$/.test(lines[at]!);
  if (!opens) return at;
  for (let i = at + 1; i < lines.length; i++) if (lines[i]!.startsWith(`${indent}}`)) return i;
  return at;
};

function members(lines: string[], from: number, to: number): Member[] {
  const out: Member[] = [];
  let doc: string[] = [];
  for (let i = from; i < to; i++) {
    const line = lines[i]!;
    const comment = /^ {4}\/\/\/ ?(.*)$/.exec(line);
    if (comment) doc.push(comment[1]!);
    else if (/^ {4}(?:@\w+(?:\([^)]*\))? )*(?:virtual |override |static )*fn /.test(line)) {
      const signature = headOf(lines, i);
      if (!/\bfn drop\(/.test(signature)) out.push({ signature, doc });
      doc = [];
    } else if (!/^ {4}@/.test(line)) doc = [];
  }
  return out;
}

function readModule({ file, only }: Reached): Module {
  const lines = readFileSync(file, "utf8").split("\n");
  const declarations: Declaration[] = [];
  const seen = new Set<string>();
  let doc: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const comment = /^\/\/\/ ?(.*)$/.exec(line);
    if (comment) {
      doc.push(comment[1]!);
      continue;
    }
    const m = DECLARATION.exec(line);
    if (m && (!only || only.has(m[3]!))) {
      const kind = m[2]!;
      const signature = headOf(lines, i).replace("export ", "");
      if (!seen.has(signature)) {
        seen.add(signature);
        const end = endOf(lines, i, "");
        let found: Member[] = [];
        if (kind === "struct" || kind === "enum") {
          const inline = /\{(.*)\}/.exec(line)?.[1];
          found = inline !== undefined ? [{ signature: inline.trim(), doc: [] }] : bodyLines(lines, i + 1, end);
        } else if (kind === "class" || kind === "interface") found = members(lines, i + 1, end);
        declarations.push({ kind, name: m[3]!, signature, doc, members: found });
      }
    }
    const impl = /^impl(?:<[^>]*>)? (?:(\w+)(?:<.*>)? for )?(\w+)/.exec(line);
    if (impl) {
      const target = declarations.find((d) => d.name === impl[2] && d.kind !== "fn");
      const found = members(lines, i + 1, endOf(lines, i, ""));
      if (target) target.members.push(...(impl[1] ? [{ signature: `// impl ${impl[1]}`, doc: [] }, ...found] : found));
    }
    if (!line.startsWith("@")) doc = [];
  }
  return { file, about: topComment(lines), declarations };
}

/** The fields of a struct or the variants of an enum, comments included. */
function bodyLines(lines: string[], from: number, to: number): Member[] {
  const out: Member[] = [];
  let doc: string[] = [];
  let inside = false;
  for (const line of lines.slice(from, to)) {
    const comment = /^ {4}\/\/\/ ?(.*)$/.exec(line);
    if (comment) doc.push(comment[1]!);
    else if (/^ {4}\S/.test(line) && !line.startsWith("    //")) {
      // The body of a method that stands in the struct is left out.
      if (inside) {
        inside = !line.startsWith("    }");
        continue;
      }
      inside = /\bfn .*\{$/.test(line);
      out.push({ signature: inside ? line.trim().replace(/\s*\{$/, "") : line.trim(), doc });
      doc = [];
    }
  }
  return out;
}

/** Text of a comment as MDX: what is code stays, the rest loses its special signs. */
const prose = (text: string) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/[<{*_[\]~#|]/g, (c) => `\\${c}`)))
    .join("");

/** Comment lines without their tags: `@cost one pass` begins a sentence "Cost: one pass", a second line of a tag goes on, `@todo` is left out. */
export function plainDoc(lines: string[]): string[] {
  const out: string[] = [];
  let last = "";
  for (const line of lines) {
    const m = /^\s*@(\w+) ?(.*)$/.exec(line);
    if (!m) {
      last = "";
      out.push(line);
      continue;
    }
    const [, tag = "", text = ""] = m;
    if (tag !== "todo") out.push(tag === last ? text : `${tag[0]!.toUpperCase()}${tag.slice(1)}: ${text}`);
    last = tag;
  }
  return out;
}

/** The comment on top of a file as MDX: paragraphs, and what is indented by four as code. */
function showAbout(lines: string[]): string {
  const blocks: string[] = [];
  for (const block of plainDoc(lines).join("\n").split(/\n\s*\n/)) {
    const code: string[] = [];
    const text: string[] = [];
    const flush = () => {
      if (text.length > 0) blocks.push(text.splice(0).map((l) => (/^\s*[*-] /.test(l) ? `- ${prose(l.replace(/^\s*[*-] /, ""))}` : prose(l.trim()))).join("\n"));
      if (code.length > 0) blocks.push(`\`\`\`text\n${code.splice(0).map((l) => l.slice(4)).join("\n")}\n\`\`\``);
    };
    for (const line of block.split("\n")) {
      const isCode = /^ {4}/.test(line) && !text.some((l) => /^\s*[*-] /.test(l));
      if (isCode ? text.length > 0 : code.length > 0) flush();
      (isCode ? code : text).push(line);
    }
    flush();
  }
  return blocks.join("\n\n");
}

const topComment = (lines: string[]) => {
  const end = lines.findIndex((l) => !l.startsWith("//"));
  return lines.slice(0, end < 0 ? lines.length : end).map((l) => l.replace(/^\/+ ?/, ""));
};

/** The first sentence of the comment on top of `file`, without the name of the module in front of it. */
export function firstSentence(file: string): string {
  const text = topComment(readFileSync(file, "utf8").split("\n")).join(" ").replace(/^std[\w/]*: /, "").replace(/\s+/g, " ");
  return /^.*?[.](?= |$)/.exec(text)?.[0] ?? "";
}

const isType =(d: Declaration) => ["class", "struct", "enum", "interface", "type"].includes(d.kind);

function show(d: Declaration): string {
  const doc = d.doc.length > 0 ? `${prose(plainDoc(d.doc).join(" "))}\n\n` : "";
  const body = d.members.flatMap((m) => [...plainDoc(m.doc).map((l) => `    /// ${l}`), `    ${m.signature}`]);
  const text = body.length > 0 ? `${d.signature} {\n${body.join("\n")}\n}` : d.signature;
  return `### ${d.kind === "fn" ? d.name.replace(/[<{*_[\]~#|&]/g, (c) => `\\${c}`) : `${d.kind} ${prose(d.name)}`}\n\n${doc}\`\`\`xlang signature\n${text}\n\`\`\`\n`;
}

/**
 * The reference of everything `index` passes on. `spec` is what a program imports: `std/collections`.
 * Undefined when nothing is exported.
 */
export function referencePage(options: { index: string; spec: string; title: string; description: string; source: (file: string) => string }): string | undefined {
  const parts: string[] = [];
  for (const it of reach(options.index)) {
    const module = readModule(it);
    if (module.declarations.length === 0) continue;
    const name = relative(dirname(options.index), it.file).replace(/(\/index)?\.xl$/, "") || "index";
    const constants = module.declarations.filter((d) => ["const", "define", "global"].includes(d.kind));
    const types = module.declarations.filter(isType);
    const calls = module.declarations.filter((d) => d.kind === "fn" || d.kind === "macro");
    const first = [...types, ...calls, ...constants][0]!.name;
    const use = it.prefix
      ? `from "${options.spec}" import ${it.prefix}   // then ${it.prefix}.${first}`
      : `from "${options.spec}" import ${first}`;
    parts.push(
      `## ${prose(name)}\n`,
      ...(module.about.length > 0 ? [`${showAbout(module.about)}\n`] : []),
      `\`\`\`xlang signature\n${use}\n\`\`\`\n`,
      `[Source](${options.source(it.file)})\n`,
      ...types.map(show),
      ...calls.map(show),
      ...(constants.length > 0 ? [`### Constants of ${prose(name)}\n\n\`\`\`xlang signature\n${constants.map((c) => c.signature).join("\n")}\n\`\`\`\n`] : []),
    );
  }
  if (parts.length === 0) return undefined;
  return `---\ntitle: ${JSON.stringify(options.title)}\ndescription: ${JSON.stringify(options.description)}\ngenerated: true\n---\n\n${parts.join("\n")}`;
}
