import { randomUUID } from "node:crypto";

import { asc, eq, inArray, like } from "drizzle-orm";
import { type z, ZodObject } from "zod";

import type * as officeGraduate from "#/content/office-graduate";
import type * as officeLibrary from "#/content/office-library";
import type * as officePresident from "#/content/office-president";
import type * as officePress from "#/content/office-press";
import type * as officeRecruitment from "#/content/office-recruitment";
import type * as officeVpEducation from "#/content/office-vp-education";
import { storedPage, storedPageIds } from "#/content/pages";
import type { Database } from "#/db/client.server";
import { librarySection, office, officeLink, officeList, officeListItem, officeMember, pageContent } from "#/db/schema";
import type { LocalizedText } from "#/lib/localized-text";
import { page, type PageId } from "#/lib/pages";
import type { OfficeLinkIcon } from "#/orpc/office/constants";
import { m } from "#/paraglide/messages";

/*===== Moving Offices to the Store =====*/
// An office whose page has moved to the content store (`src/content/office-<slug>.ts`) still has its rows in the office
// tables until every office has moved (docs/future-plan/flat-pages/plan.md, step 3). Its document is built from those
// rows once, keeping their ids and photos, so what an editor already changed on the server comes along. The seed's
// `offices` part runs it, on a fresh database right after loading the offices and on the server as a deploy step.

/**
 * Every part a moved office's document can have, with the types its page gives it. Each page declares only the parts
 * it shows, so the document is cut down to the page's schema before it's checked.
 */
type OfficeDocument = z.input<typeof officeLibrary.schema> &
  z.input<typeof officePresident.schema> &
  z.input<typeof officeVpEducation.schema> &
  z.input<typeof officeGraduate.schema> &
  z.input<typeof officePress.schema> &
  z.input<typeof officeRecruitment.schema>;

type Person = NonNullable<OfficeDocument["head"]>;
type Book = OfficeDocument["shelves"][number]["books"][number];

/** An office's rows, as the tables or the seed hold them. */
export type OfficeRows = {
  pageId: PageId;
  intro: LocalizedText | null;
  lede: LocalizedText;
  place: LocalizedText | null;
  hours: LocalizedText | null;
  phone: string | null;
  fax: string | null;
  email: string | null;
  /** Whose notices it shows; the page names the category in its own code. */
  feedCategory: string | null;
  duties: LocalizedText[];
  notes: LocalizedText[];
  /** Its card lists, each a section of its page. */
  lists: {
    id: string;
    title: LocalizedText;
    items: { id: string; title: LocalizedText; text: LocalizedText | null; url: string | null; image: string | null }[];
  }[];
  faq: { question: LocalizedText; answer: LocalizedText }[];
  schedules: {
    title: LocalizedText;
    columns: LocalizedText[];
    rows: { label: LocalizedText; cells: LocalizedText[] }[];
  }[];
  members: (Omit<Person, "id" | "photo"> & { id: string; role: string; term: string | null; photo: string | null })[];
  links: { id: string; title: LocalizedText; description: LocalizedText | null; url: string; icon: OfficeLinkIcon }[];
  /** Its sections in the forms library, by key. */
  files: string[];
};

type Message = (inputs?: Record<string, never>, options?: { locale?: "fa" | "en" }) => string;

/** A message in both languages, for a heading that starts as the one every office page had. */
function both(message: Message): LocalizedText {
  return { fa: message({}, { locale: "fa" }), en: message({}, { locale: "en" }) };
}

/** A part of the document, and whether the office has anything in it: a page may leave out only an empty part. */
type Part<Value> = { value: Value; filled: boolean };

/**
 * An office's document from its rows, with only the parts its page declares (`keys`, the top-level keys of its
 * schema). `newId` names what had no id of its own (a question, a table, a table's row): a uuid on the server, a
 * readable one for a page's starting document.
 *
 * @throws When the office has something its page has no place for: a part the page leaves out.
 */
export function officeDocument({
  rows,
  keys,
  newId = () => randomUUID(),
}: {
  rows: OfficeRows;
  keys: ReadonlySet<string>;
  newId?: (hint: string) => string;
}): Partial<OfficeDocument> {
  const entry = page(rows.pageId);
  const person = ({ role: _role, term: _term, ...member }: OfficeRows["members"][number]): Person => ({
    ...member,
    photo: member.photo as Person["photo"],
  });
  const head = rows.members.find((member) => member.role === "head");
  const staff = rows.members.filter((member) => member.role === "staff");
  const former = rows.members.filter((member) => member.role === "former");
  // The head stands beside what the office is and does; with neither, first among the staff.
  const hasAbout = !!rows.intro || rows.duties.length > 0;
  // A card list with pictures (the press's books) is a shelf of covers; the rest stay card lists.
  const hasPictures = (list: OfficeRows["lists"][number]) => list.items.some((item) => item.image);
  const shelves = rows.lists.filter(hasPictures);
  const lists = rows.lists.filter((list) => !hasPictures(list));

  /*------ Parts ------*/
  const parts: { [Key in keyof OfficeDocument]-?: Part<OfficeDocument[Key]> } = {
    // The registry's name, which the page showed as its heading until now.
    title: { value: both(entry.title as Message), filled: true },
    lede: { value: rows.lede, filled: true },
    contact: {
      value: { phone: rows.phone, fax: rows.fax, email: rows.email, place: rows.place, hours: rows.hours },
      filled: true,
    },
    tools: {
      value: {
        title: both(m.office_tools_title),
        systemsTitle: both(m.office_tools_systems),
        systems: rows.links.flatMap(({ id, icon, title, description, url }) =>
          description ? [{ id, icon, title, description, href: url }] : [],
        ),
        linksTitle: both(m.office_tools_links),
        links: rows.links.flatMap(({ id, icon, title, description, url }) =>
          description ? [] : [{ id, icon, title, href: url }],
        ),
      },
      filled: rows.links.length > 0,
    },
    about: { value: { title: both(m.office_about_title), intro: rows.intro }, filled: !!rows.intro },
    duties: {
      value: { title: both(m.office_duties_title), items: rows.duties },
      filled: rows.duties.length > 0,
    },
    head: { value: head ? person(head) : null, filled: !!head },
    lists: {
      value: lists.map((list) => ({
        id: list.id,
        title: list.title,
        items: list.items.map(({ id, title, text, url }) => ({ id, title, text, href: url })),
      })),
      filled: lists.length > 0,
    },
    shelves: {
      value: shelves.map((list) => ({
        id: list.id,
        title: list.title,
        books: list.items.map(({ id, title, text, url, image }) => ({
          id,
          title,
          text,
          href: url,
          cover: image as Book["cover"],
        })),
      })),
      filled: shelves.length > 0,
    },
    notices: { value: { title: both(m.office_notices_title) }, filled: !!rows.feedCategory },
    notes: {
      value: { title: both(m.office_notes_title), items: rows.notes },
      filled: rows.notes.length > 0,
    },
    hours: {
      value: {
        title: both(m.office_hours_title),
        tables: rows.schedules.map((table) => ({
          id: newId(table.title.en ?? table.title.fa),
          title: table.title,
          corner: both(m.office_schedule_service),
          columns: table.columns,
          rows: table.rows.map((row) => ({ id: newId(row.label.en ?? row.label.fa), ...row })),
        })),
      },
      filled: rows.schedules.length > 0,
    },
    faq: {
      value: {
        title: both(m.office_faq_title),
        entries: rows.faq.map((question) => ({
          id: newId(question.question.en ?? question.question.fa),
          ...question,
        })),
      },
      filled: rows.faq.length > 0,
    },
    files: { value: rows.files, filled: rows.files.length > 0 },
    people: {
      value: {
        // With nothing about the office, the head leads the roster, and the heading says so.
        title: both(head && !hasAbout ? m.office_people_with_head_title : m.office_people_title),
        staff: staff.map(person),
      },
      filled: staff.length > 0,
    },
    former: {
      value: {
        title: both(m.office_former_title),
        people: former.map((member) => ({ ...person(member), term: member.term })),
      },
      filled: former.length > 0,
    },
  };

  /*------ Cut to the page ------*/
  const document: Partial<OfficeDocument> = {};
  for (const [key, part] of Object.entries(parts) as [keyof OfficeDocument, Part<unknown>][]) {
    if (keys.has(key)) Object.assign(document, { [key]: part.value });
    else if (part.filled) throw new Error(`${rows.pageId} has ${key}, which its document has no place for`);
  }
  return document;
}

/** The top-level keys a page's schema declares. */
export function documentKeys(schema: z.ZodType): Set<string> {
  if (!(schema instanceof ZodObject)) throw new Error("An office page's schema must be an object");
  return new Set(Object.keys(schema.shape));
}

/*===== Move =====*/

/** The stored pages that are offices, by slug. */
function storedOffices(): { pageId: PageId; slug: string }[] {
  return storedPageIds().flatMap((pageId) =>
    pageId.startsWith("office-") ? [{ pageId: pageId as PageId, slug: pageId.slice("office-".length) }] : [],
  );
}

/** The stored office pages whose document isn't in the store yet. */
export async function unmovedOffices({ db }: { db: Database }): Promise<{ pageId: PageId; slug: string }[]> {
  const offices = storedOffices();
  if (offices.length === 0) return [];
  const moved = await db
    .select({ pageId: pageContent.pageId })
    .from(pageContent)
    .where(
      inArray(
        pageContent.pageId,
        offices.map((one) => one.pageId),
      ),
    );
  const done = new Set(moved.map((row) => row.pageId));
  return offices.filter((one) => !done.has(one.pageId));
}

/**
 * Builds the document of each stored office page that has none yet from its rows, and stores it with the office's own
 * «last updated». Each is checked against its page's schema first; one that doesn't fit stops the run.
 *
 * @returns How many were moved. An office with no rows (not loaded) is left for its page's starting document.
 */
export async function moveOffices({ db }: { db: Database }): Promise<number> {
  let count = 0;
  for (const { pageId, slug } of await unmovedOffices({ db })) {
    const [record] = await db.select().from(office).where(eq(office.slug, slug));
    if (!record) continue;
    const stored = storedPage(pageId);
    if (!stored) continue;
    const [members, links, lists, sections] = await Promise.all([
      db.select().from(officeMember).where(eq(officeMember.officeId, record.id)).orderBy(asc(officeMember.position)),
      db.select().from(officeLink).where(eq(officeLink.officeId, record.id)).orderBy(asc(officeLink.position)),
      db.select().from(officeList).where(eq(officeList.officeId, record.id)).orderBy(asc(officeList.position)),
      db.select({ key: librarySection.key }).from(librarySection).where(eq(librarySection.officeId, record.id)),
    ]);
    // Which of the forms library's sections it shows is the developer's, so it comes from the page's code. The library
    // may not even be loaded yet (the seed loads it after the offices); when it is, a section the office owns and the
    // page leaves out would vanish from the page.
    const files = (stored.initial as Partial<Pick<OfficeDocument, "files">>).files ?? [];
    const missing = sections.filter((section) => !files.includes(section.key));
    if (missing.length > 0) {
      const keys = missing.map((section) => section.key).join(", ");
      throw new Error(`The office ${slug} has the library's ${keys}, which its page's files leave out`);
    }
    const items =
      lists.length === 0
        ? []
        : await db
            .select()
            .from(officeListItem)
            .where(
              inArray(
                officeListItem.listId,
                lists.map((list) => list.id),
              ),
            )
            .orderBy(asc(officeListItem.position));

    const document = officeDocument({
      keys: documentKeys(stored.schema),
      rows: {
        pageId,
        ...record,
        lists: lists.map((list) => ({
          id: list.id,
          title: list.title,
          items: items
            .filter((item) => item.listId === list.id)
            .map((item) => ({
              id: item.id,
              title: item.title,
              text: item.text,
              url: item.url,
              image: item.imageMediaId,
            })),
        })),
        members: members.map((member) => ({
          id: member.id,
          role: member.role,
          honorific: member.honorific as Person["honorific"],
          name: member.name,
          jobTitle: member.jobTitle,
          rank: member.rank as Person["rank"],
          degree: member.degree,
          phone: member.phone,
          email: member.email,
          resumeUrl: member.resumeUrl,
          term: member.term,
          photo: member.photoMediaId,
        })),
        links: links.map((link) => ({ ...link, icon: link.icon as OfficeLinkIcon })),
        files,
      },
    });
    const checked = stored.schema.safeParse(document);
    if (!checked.success)
      throw new Error(`The office ${slug} doesn't fit its page's document: ${checked.error.message}`);
    await db.insert(pageContent).values({ pageId, content: document, updatedAt: record.updatedAt });
    count += 1;
  }
  return count;
}

/** The stored office pages' documents, for replacing the offices: their photos are the caller's to delete. */
export function clearOfficeDocuments({ db }: { db: Database }): Promise<{ pageId: string; content: unknown }[]> {
  return db
    .delete(pageContent)
    .where(like(pageContent.pageId, "office-%"))
    .returning({ pageId: pageContent.pageId, content: pageContent.content });
}
