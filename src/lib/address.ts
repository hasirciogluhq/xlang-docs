/** The address of the Markdown text of a page. */
export const markdownUrl = (url: string) => (url === "/" ? "/index.md" : `${url.replace(/\/$/, "")}.md`);
