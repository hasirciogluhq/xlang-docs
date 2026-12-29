// What a page may use besides Markdown: Callout, Cards, Card, Tabs, Tab, Package, PackageList. scripts/markdown.ts turns the same
// ones into plain Markdown; a new one goes into both files.
import { Link } from "@tanstack/react-router";
import { Tabs as TabsRoot, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { Children, type ComponentProps, isValidElement, type ReactElement, type ReactNode, useRef, useState } from "react";
import packages from "../../data/packages.json";
import { localize, say } from "../lib/nav";
import { BASE, REGISTRY, TABS } from "../site";
import { useLocale } from "./doc-page";
import { Icon } from "./icon";

function Anchor({ href = "", ...props }: ComponentProps<"a">) {
  const locale = useLocale();
  if (!href.startsWith("/")) return <a href={href} {...props} />;
  // A file, such as /llms.txt, and not a page.
  if (/\.\w+$/.test(href)) return <a href={BASE + href} {...props} />;
  const [to = "", hash] = localize(href, locale).split("#");
  return <Link to={to} hash={hash} {...(props as object)} />;
}

function heading(Tag: "h2" | "h3" | "h4") {
  return ({ id, children, ...props }: ComponentProps<"h2">) => (
    <Tag id={id} {...props}>
      {id ? <a href={`#${id}`}>{children}</a> : children}
    </Tag>
  );
}

type Block = ComponentProps<"pre"> & { "data-title"?: string; "data-badge"?: string; "data-lang"?: string; "data-wrong"?: string };

function CodeBlock({ "data-title": title, "data-badge": badge, "data-wrong": wrong, "data-lang": lang, className, style, children, tabIndex }: Block) {
  const locale = useLocale();
  const box = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(box.current?.textContent ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <figure className="block" data-wrong={wrong} data-output={badge === "output" || undefined}>
      {(title || badge) && (
        <figcaption>
          <span>{title}</span>
          {badge && <em>{badge}</em>}
        </figcaption>
      )}
      <pre ref={box} className={className} style={style} data-lang={lang} tabIndex={tabIndex}>
        {children}
      </pre>
      <button type="button" onClick={copy} aria-label={say(locale, copied ? "copied" : "copy")}>
        <Icon name={copied ? "check" : "copy"} className="size-4" />
      </button>
    </figure>
  );
}

const CALLOUTS = { info: "info", tip: "success", warning: "warning" } as const;

function Callout({ kind = "info", title, children }: { kind?: keyof typeof CALLOUTS; title?: string; children: ReactNode }) {
  return (
    <div className="callout" data-kind={kind}>
      <Icon name={CALLOUTS[kind]} className="size-5" />
      <div>
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

const Cards = ({ children }: { children: ReactNode }) => <div className="cards">{children}</div>;

function Card({ title, href, icon, children }: { title: string; href: string; icon?: string; children?: ReactNode }) {
  return (
    <Anchor href={href} className="card">
      {icon && <Icon name={icon} className="size-6" />}
      <strong>{title}</strong>
      <span>{children}</span>
    </Anchor>
  );
}

const Tab = ({ children }: { title: string; children: ReactNode }) => children;

/** All panels are in the HTML, also the hidden ones, for readers that do not run scripts. */
function Tabs({ children }: { children: ReactNode }) {
  const tabs = Children.toArray(children).filter(isValidElement) as ReactElement<ComponentProps<typeof Tab>>[];
  return (
    <TabsRoot defaultValue={tabs[0]?.props.title} className="text-tabs">
      <TabsList>
        {tabs.map(({ props: { title } }) => (
          <TabsTab key={title} value={title}>
            {title}
          </TabsTab>
        ))}
      </TabsList>
      {tabs.map(({ props: { title, children } }) => (
        <TabsPanel key={title} value={title} keepMounted>
          {children}
        </TabsPanel>
      ))}
    </TabsRoot>
  );
}

/** The facts of a package from the registry: `<Package name="xl-fiber" />`. */
function Package({ name }: { name: string }) {
  const it = packages.find((p) => p.name === name);
  if (!it) throw new Error(`the registry has no package ${name}`);
  return (
    <div className="package">
      <Icon name={TABS.find((t) => t.package === name)?.icon ?? "package"} className="size-7" />
      <div>
        <strong>{it.id}</strong>
        <span>
          {it.latest} · {it.license} · <a href={`${REGISTRY}/${it.id}`}>registry</a> · <a href={`https://${it.id}`}>source</a>
        </span>
      </div>
      <code>xl pkg install {it.id}</code>
    </div>
  );
}

function PackageList() {
  return (
    <table>
      <thead>
        <tr>
          <th>Package</th>
          <th>Version</th>
          <th>What it does</th>
        </tr>
      </thead>
      <tbody>
        {packages.map((p) => {
          const tab = TABS.find((t) => t.package === p.name);
          return (
            <tr key={p.id}>
              <td>{tab ? <Anchor href={`/${tab.dir}/`}>{p.name}</Anchor> : <a href={`${REGISTRY}/${p.id}`}>{p.name}</a>}</td>
              <td>{p.latest}</td>
              <td>{p.description}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Table = (props: ComponentProps<"table">) => (
  <div className="table">
    <table {...props} />
  </div>
);

export const mdxComponents = {
  a: Anchor,
  h2: heading("h2"),
  h3: heading("h3"),
  h4: heading("h4"),
  pre: CodeBlock,
  table: Table,
  Callout,
  Cards,
  Card,
  Tabs,
  Tab,
  Package,
  PackageList,
};
