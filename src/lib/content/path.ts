import type { z } from "zod";

import { type ContentField, fieldOf } from "#/lib/content/field";
import type { LocalizedText } from "#/lib/localized-text";
import type { PageId } from "#/lib/pages";
import type { Media } from "#/orpc/media/contract";

/*===== Paths =====*/
// An edit names one place in a page's document with a path: `intro`, `members[id=3f2a…].phone`, `duties[2]`,
// `fields[id=…].tracks[id=…].files[0].title`. A row with an `id` is named by it, so an edit lands on the same row
// whatever was added or removed before it; a plain list's item is named by its place.

export type PathSegment = { key: string } | { id: string } | { index: number };

const SEGMENT = /^(?:\.?([A-Za-z][A-Za-z0-9]*)|\[id=([^\]]+)\]|\[(\d{1,6})\])/;

/** The path's segments, or nothing when it isn't one. It starts with a key; `.` comes before every later key. */
export function parsePath(path: string): PathSegment[] | undefined {
  const segments: PathSegment[] = [];
  let rest = path;
  while (rest) {
    const match = SEGMENT.exec(rest);
    if (!match) return undefined;
    const [whole, key, id, index] = match;
    if (key !== undefined) {
      if (whole.startsWith(".") === (segments.length === 0)) return undefined;
      segments.push({ key });
    } else if (id !== undefined) {
      if (segments.length === 0) return undefined;
      segments.push({ id });
    } else {
      if (segments.length === 0) return undefined;
      segments.push({ index: Number(index) });
    }
    rest = rest.slice(whole.length);
  }
  return segments.length > 0 ? segments : undefined;
}

/** Whether a segment names an item of a list, by id or by place. */
export function isItem(segment: PathSegment): segment is { id: string } | { index: number } {
  return !("key" in segment);
}

/*===== Schema =====*/

/** A place in a schema: the schema under any wrappers, the field it was declared with, and whether it may be `null`. */
export type SchemaNode = { schema: z.ZodType; field: ContentField | undefined; nullable: boolean };

type Def = { type: string; innerType?: z.ZodType; shape?: Record<string, z.ZodType>; element?: z.ZodType };

const WRAPPERS = new Set(["nullable", "optional", "default", "readonly", "nonoptional", "prefault"]);

function defOf(schema: z.ZodType): Def {
  return schema.def as unknown as Def;
}

/** Looks through `.nullable()` and the like. A field declared on the inner schema or on a wrapper both count. */
function look(schema: z.ZodType): SchemaNode {
  let current = schema;
  let field = fieldOf(current);
  let nullable = false;
  for (let def = defOf(current); WRAPPERS.has(def.type) && def.innerType; def = defOf(current)) {
    if (def.type === "nullable" || def.type === "optional") nullable = true;
    current = def.innerType;
    field ??= fieldOf(current);
  }
  return { schema: current, field, nullable };
}

function child(node: SchemaNode, segment: PathSegment): SchemaNode | undefined {
  const def = defOf(node.schema);
  if ("key" in segment) {
    const shape = def.type === "object" ? def.shape : undefined;
    return shape && Object.hasOwn(shape, segment.key) ? look(shape[segment.key] as z.ZodType) : undefined;
  }
  // A row is named by its id, so an edit lands on it whatever moved; anything else in a list by its place.
  const named = node.field?.kind === "rows" ? "id" in segment : "index" in segment;
  return def.type === "array" && def.element && named ? look(def.element) : undefined;
}

/**
 * What a path names in a schema. `list` is the list holding it, when the path ends on one of a list's items: a
 * plain text list's item and a row are changed through their list's field.
 */
export function describePath({
  schema,
  segments,
}: {
  schema: z.ZodType;
  segments: PathSegment[];
}): { node: SchemaNode; list: SchemaNode | undefined } | undefined {
  let node = look(schema);
  let parent: SchemaNode | undefined;
  for (const segment of segments) {
    const next = child(node, segment);
    if (!next) return undefined;
    parent = node;
    node = next;
  }
  const last = segments.at(-1);
  return { node, list: last && isItem(last) ? parent : undefined };
}

/** Every schema in a row's shape, by key, for building a new row. */
export function rowShape(list: SchemaNode): Record<string, SchemaNode> | undefined {
  const element = defOf(list.schema).element;
  const shape = element ? defOf(look(element).schema).shape : undefined;
  return shape && Object.fromEntries(Object.entries(shape).map(([key, schema]) => [key, look(schema)]));
}

/**
 * What a new row starts with where nothing was given: `null` where it may be empty, an empty list for a list, `false`
 * for a yes-or-no. Nothing when the value has to be given.
 */
export function blankValue(node: SchemaNode): { value: unknown } | undefined {
  if (node.nullable) return { value: null };
  const type = defOf(node.schema).type;
  if (type === "array") return { value: [] };
  if (type === "boolean") return { value: false };
  return undefined;
}

/*===== Document =====*/

/** Where a value sits in a document: its holder and its key there. */
export type Slot = { holder: Record<string, unknown> | unknown[]; key: string | number };

/**
 * The slot a path names in a document, or nothing when a step on the way isn't there. The last step may be one past a
 * list's end, where a new item would go; the caller decides whether that's allowed.
 */
export function locate({ document, segments }: { document: unknown; segments: PathSegment[] }): Slot | undefined {
  let current: unknown = document;
  let slot: Slot | undefined;
  for (const [place, segment] of segments.entries()) {
    const last = place === segments.length - 1;
    if ("key" in segment) {
      if (!isRecord(current) || !Object.hasOwn(current, segment.key)) return undefined;
      slot = { holder: current, key: segment.key };
    } else {
      if (!Array.isArray(current)) return undefined;
      const index =
        "id" in segment ? current.findIndex((item) => isRecord(item) && item.id === segment.id) : segment.index;
      if (index < 0 || index > current.length || (index === current.length && !last)) return undefined;
      slot = { holder: current, key: index };
    }
    current = (slot.holder as Record<string | number, unknown>)[slot.key];
  }
  return slot;
}

export function slotValue(slot: Slot): unknown {
  return (slot.holder as Record<string | number, unknown>)[slot.key];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Rebuilds a document, calling `visit` on each value declared with a field (outermost first). `visit` returns
 * `{ value }` to put that in its place, or nothing to keep going inside it. A document that matches its schema is
 * assumed: the store checks every write.
 */
export function mapContent({
  schema,
  value,
  visit,
}: {
  schema: z.ZodType;
  value: unknown;
  visit: (input: { field: ContentField; value: unknown }) => { value: unknown } | undefined;
}): unknown {
  const node = look(schema);
  if (value === null || value === undefined) return value;
  if (node.field) {
    const replaced = visit({ field: node.field, value });
    if (replaced) return replaced.value;
  }
  const def = defOf(node.schema);
  if (def.type === "object" && def.shape && isRecord(value)) {
    const shape = def.shape;
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        shape[key] ? mapContent({ schema: shape[key], value: inner, visit }) : inner,
      ]),
    );
  }
  if (def.type === "array" && def.element && Array.isArray(value)) {
    const element = def.element;
    return value.map((item) => mapContent({ schema: element, value: item, visit }));
  }
  return value;
}

/*===== Types =====*/

type Primitive = string | number | boolean | null | undefined;

type ItemSegment<Item> = Item extends { id: string } ? `[id=${string}]` : `[${number}]`;

type Below<Value> =
  NonNullable<Value> extends Primitive | LocalizedText
    ? never
    : NonNullable<Value> extends readonly (infer Item)[]
      ? ItemSegment<Item> | `${ItemSegment<Item>}${Below<Item>}`
      : `.${ContentPath<NonNullable<Value>>}`;

/** Every path into a document of type `Document`, so a mistyped one is a type error. */
export type ContentPath<Document> = {
  [Key in keyof Document & string]: Key | `${Key}${Below<Document[Key]>}`;
}[keyof Document & string];

/**
 * A document as a page reads it: each text in the request's language, each photo its variants, each file's url one a
 * browser can fetch.
 */
export type PublicContent<Value> =
  Value extends z.core.$brand<"MediaId">
    ? Media
    : Value extends LocalizedText
      ? string
      : Value extends Primitive
        ? Value
        : Value extends readonly (infer Item)[]
          ? PublicContent<Item>[]
          : { [Key in keyof Value]: PublicContent<Value[Key]> };

/*===== Addresses =====*/

/** One place in one page's document, with the field that says how it's edited. What the edit controls take. */
export type ContentAddress = { page: PageId; path: string; field: ContentField };

/**
 * Names places in a page's document for its edit controls: `const at = contentAt({ page: "privacy", schema });` then
 * `at("sections[id=legal-basis].title")`.
 *
 * @throws When the path names nothing declared with a field: a mistake in the page, not something a visitor causes.
 */
export function contentAt<Schema extends z.ZodType>({ page, schema }: { page: PageId; schema: Schema }) {
  return (path: ContentPath<z.infer<Schema>>): ContentAddress => {
    const segments = parsePath(path);
    const found = segments && describePath({ schema, segments });
    const field = found?.node.field ?? found?.list?.field;
    if (!field) throw new Error(`${page}: nothing editable at ${path}`);
    return { page, path, field };
  };
}
