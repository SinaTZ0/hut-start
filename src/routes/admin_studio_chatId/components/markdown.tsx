import { EyeIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { type ExtraProps, Streamdown } from "streamdown";

import { m } from "#/paraglide/messages";

import { isSitePath, useShowInPreview } from "../show-in-preview";

/*===== Markdown =====*/
// The agent's text in the chat (its answers and its thinking), rendered as markdown with Streamdown, ported from the
// prototype (`../sdk-page-builder/src/routes/home/markdown.tsx`). Streamdown repairs markdown cut off mid-stream (an
// open `**` or code fence), so a streaming answer never flashes raw syntax. The admin's own messages stay plain text.
//
// Kept small on purpose: no highlighting, KaTeX or Mermaid plugins, no copy or download controls, and nothing that
// loads from outside the app.

/**
 * Renders `text` as markdown. `streaming` while the model is still writing it: an open code fence is then shown as
 * still arriving rather than as a finished block. Each block takes its own direction (Paragraphs, below): the agent
 * answers in Persian, but its file names and commands are English.
 */
export function Markdown({ text, streaming }: { text: string; streaming: boolean }) {
  return (
    <Streamdown
      className={markdownClasses}
      isAnimating={streaming}
      controls={false}
      // Raw HTML stays text: without `rehype-raw` (and the `rehype-sanitize` that cleans up after it), Streamdown shows
      // an HTML tag the model writes as it is.
      rehypePlugins={[]}
      urlTransform={safeUrl}
      // An image would load from wherever the model points it.
      disallowedElements={["img"]}
      // Streamdown's own guard opens a confirm dialog on every link; `safeUrl` already keeps only web and mail links.
      linkSafety={{ enabled: false }}
      components={COMPONENTS}
    >
      {text}
    </Streamdown>
  );
}

// Chat-sized: the app's body text throughout, headings a step up at most, and list markers outside the text so a long
// item wraps under its own words. A table keeps only its own border.
const markdownClasses = [
  "space-y-3 [&_:is(li,h1,h2,h3,h4,h5,h6)]:[unicode-bidi:plaintext]",
  "[&_:is(h1,h2,h3)]:mt-5 [&_:is(h1,h2,h3)]:mb-1 [&_:is(h1,h2,h3)]:text-body-lg [&_:is(h1,h2,h3)]:font-semibold",
  "[&_:is(h4,h5,h6)]:mt-4 [&_:is(h4,h5,h6)]:mb-1 [&_:is(h4,h5,h6)]:text-body [&_:is(h4,h5,h6)]:font-semibold",
  "[&_:is(ul,ol)]:list-outside [&_:is(ul,ol)]:ps-5",
  "[&_[data-streamdown=table-wrapper]]:border-0 [&_[data-streamdown=table-wrapper]]:bg-transparent",
  "[&_[data-streamdown=table-wrapper]]:p-0",
].join(" ");

/*===== Links =====*/

/** Where Streamdown points a link whose `(url)` hasn't arrived yet. */
const INCOMPLETE_LINK = "streamdown:incomplete-link";

/**
 * Keeps web and mail links, paths on the site (`/aerospace`, opened in the preview) and Streamdown's half-written link;
 * any other URL, a `javascript:` one first of all, becomes empty and its text is shown without a link.
 */
function safeUrl(url: string): string {
  return /^(https?:|mailto:)/i.test(url) || isSitePath(url) || url === INCOMPLETE_LINK ? url : "";
}

/**
 * A web link opens in a new tab. A path on the site is the agent pointing at a page it changed (`AGENTS.md` → Your
 * Answer to the Admin): it opens that page in the preview, never in this tab, where it would leave the studio.
 */
function MarkdownLink({ href, children }: ComponentProps<"a"> & ExtraProps) {
  const showInPreview = useShowInPreview();
  if (!href || href === INCOMPLETE_LINK) return <span>{children}</span>;
  if (isSitePath(href)) {
    if (!showInPreview) return <span>{children}</span>;
    return (
      <button
        type="button"
        onClick={() => showInPreview(href)}
        title={m.studio_show_in_preview()}
        className="inline-flex cursor-pointer items-center gap-1 font-medium text-primary underline"
      >
        {children}
        <EyeIcon aria-hidden className="size-4 shrink-0" />
        <span className="sr-only"> ({m.studio_show_in_preview()})</span>
      </button>
    );
  }
  return (
    // Opens beside the studio: the chat stays where it is.
    <a href={href} target="_blank" rel="noreferrer" className="font-medium wrap-anywhere text-primary underline">
      {children}
      <span className="sr-only"> {m.common_new_tab()}</span>
    </a>
  );
}

/*===== Code =====*/

/**
 * Code: Streamdown marks fenced code with `data-block`, so anything else is inline code. A fence is plain monospaced
 * text, left to right, in a muted box that scrolls; no highlighting, so its language goes unused.
 */
function MarkdownCode({ children, node: _node, ...props }: ComponentProps<"code"> & ExtraProps) {
  if (!("data-block" in props)) {
    return (
      <code dir="ltr" className="rounded-sm bg-muted px-1 py-0.5 font-mono text-body-sm">
        {children}
      </code>
    );
  }
  const code = typeof children === "string" ? children.replace(/\n$/, "") : children;
  return (
    <pre
      dir="ltr"
      className="flex max-h-64 flex-col overflow-auto rounded-md bg-muted p-3 font-mono text-caption break-all whitespace-pre-wrap text-foreground"
    >
      <code>{code}</code>
    </pre>
  );
}

/*===== Paragraphs =====*/

/**
 * A paragraph takes its direction from its first letter (`dir="auto"`), where list items and headings use
 * `unicode-bidi: plaintext`: plaintext can't see into a button, so a line holding only a page's button (a Persian name)
 * would be laid out left to right. A list item keeps plaintext, which leaves its marker on the list's side.
 */
function MarkdownParagraph({ node: _node, ...props }: ComponentProps<"p"> & ExtraProps) {
  return <p dir="auto" {...props} />;
}

const COMPONENTS = { a: MarkdownLink, code: MarkdownCode, p: MarkdownParagraph };
