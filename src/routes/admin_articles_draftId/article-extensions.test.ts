import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { ARTICLE_EXTENSIONS, storableBody } from "./article-extensions";

const schema = getSchema(ARTICLE_EXTENSIONS);

const bulletList = (content: unknown[]) => ({ type: "bulletList", content: [{ type: "listItem", content }] });

describe("the editor and the article page", () => {
  it("offers nothing the page can't draw", () => {
    expect(Object.keys(schema.nodes).toSorted()).toEqual([
      "attachment",
      "bulletList",
      "doc",
      "gallery",
      "hardBreak",
      "heading",
      "image",
      "listItem",
      "orderedList",
      "paragraph",
      "table",
      "tableCell",
      "tableHeader",
      "tableRow",
      "text",
    ]);
    expect(Object.keys(schema.marks).toSorted()).toEqual(["bold", "link"]);
  });

  it("stores what the page reads, in the same shape", () => {
    const body: ArticleBody = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "تیتر" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "پررنگ", marks: [{ type: "bold" }] },
            { type: "hardBreak" },
            { type: "text", text: "پیوند", marks: [{ type: "link", attrs: { href: "/news" } }] },
          ],
        },
        {
          type: "orderedList",
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "یک" }] }] }],
        },
        { type: "image", attrs: { src: "article/1/full.webp", alt: "توضیح", width: 800, height: 600 } },
        { type: "gallery", attrs: { images: [{ src: "article/2/full.webp", alt: "" }] } },
        { type: "attachment", attrs: { href: "file/3.pdf", label: "فرم", ext: "pdf", size: 1024 } },
        {
          type: "table",
          content: [
            { type: "tableRow", content: [{ type: "tableHeader", content: [{ type: "paragraph" }] }] },
            { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph" }] }] },
          ],
        },
      ],
    };

    expect(storableBody(schema.nodeFromJSON(body).toJSON())).toEqual(body);
  });

  it("can't nest a list, which the page doesn't draw", () => {
    const nested = bulletList([{ type: "paragraph" }, bulletList([{ type: "paragraph" }])]);

    expect(() => schema.nodeFromJSON({ type: "doc", content: [nested] }).check()).toThrow("Invalid content");
  });

  it("leaves out the empty lines", () => {
    const line = { type: "paragraph", content: [{ type: "text", text: "متن" }] };

    expect(
      storableBody({ type: "doc", content: [{ type: "paragraph" }, line, { type: "paragraph" }] }).content,
    ).toEqual([line]);
  });
});
