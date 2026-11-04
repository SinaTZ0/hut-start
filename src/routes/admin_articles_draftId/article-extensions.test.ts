import { getSchema } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import type { ArticleBody } from "#/orpc/home-feed/article-body";
import { ARTICLE_EXTENSIONS, storableBody } from "./article-extensions";

const schema = getSchema(ARTICLE_EXTENSIONS);

const bulletList = (content: unknown[]) => ({ type: "bulletList", content: [{ type: "listItem", content }] });

describe("the editor and the article page", () => {
  it("offers nothing the page can't draw", () => {
    expect(Object.keys(schema.nodes).toSorted()).toEqual([
      "bulletList",
      "doc",
      "hardBreak",
      "heading",
      "listItem",
      "orderedList",
      "paragraph",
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
