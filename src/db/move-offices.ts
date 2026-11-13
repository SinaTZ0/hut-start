import { randomUUID } from "node:crypto";

import { asc, eq, inArray, like } from "drizzle-orm";
import type { z } from "zod";

import type * as officeLibrary from "#/content/office-library";
import { storedPage, storedPageIds } from "#/content/pages";
import type { Database } from "#/db/client.server";
import { office, officeLink, officeMember, pageContent } from "#/db/schema";
import type { LocalizedText } from "#/lib/localized-text";
import { page, type PageId } from "#/lib/pages";
import type { OfficeLinkIcon } from "#/orpc/office/constants";
import { m } from "#/paraglide/messages";

/*===== Moving Offices to the Store =====*/
// An office whose page has moved to the content store (`src/content/office-<slug>.ts`) still has its rows in the office
// tables until every office has moved (docs/future-plan/flat-pages/plan.md, step 3). Its document is built from those
// rows once, keeping their ids and photos, so what an editor already changed on the server comes along. The seed's
// `offices` part runs it, on a fresh database right after loading the offices and on the server as a deploy step.

/** The shape every moved office starts from: the library's, which the others copy. */
type OfficeDocument = z.input<typeof officeLibrary.schema>;

type Person = NonNullable<OfficeDocument["head"]>;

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
  faq: { question: LocalizedText; answer: LocalizedText }[];
  schedules: {
    title: LocalizedText;
    columns: LocalizedText[];
    rows: { label: LocalizedText; cells: LocalizedText[] }[];
  }[];
  members: (Omit<Person, "id" | "photo"> & { id: string; role: string; photo: string | null })[];
  links: { id: string; title: LocalizedText; description: LocalizedText | null; url: string; icon: OfficeLinkIcon }[];
  /** Its sections in the forms library, by key. */
  files: string[];
};

type Message = (inputs?: Record<string, never>, options?: { locale?: "fa" | "en" }) => string;

/** A message in both languages, for a heading that starts as the one every office page had. */
function both(message: Message): LocalizedText {
  return { fa: message({}, { locale: "fa" }), en: message({}, { locale: "en" }) };
}

/**
 * An office's document from its rows. `newId` names what had no id of its own (a question, a table, a table's row): a
 * uuid on the server, a readable one for a page's starting document.
 *
 * @throws When the office has former heads, which the library's shape has no place for yet.
 */
export function officeDocument({
  rows,
  newId = () => randomUUID(),
}: {
  rows: OfficeRows;
  newId?: (hint: string) => string;
}): OfficeDocument {
  const entry = page(rows.pageId);
  const person = ({ role: _role, ...member }: OfficeRows["members"][number]): Person => ({
    ...member,
    photo: member.photo as Person["photo"],
  });
  const head = rows.members.find((member) => member.role === "head");
  if (rows.members.some((member) => member.role === "former")) {
    throw new Error(`${rows.pageId} lists former heads, which its document has no place for yet`);
  }

  return {
    // The registry's name, which the page showed as its heading until now.
    title: both(entry.title as Message),
    lede: rows.lede,
    contact: { phone: rows.phone, fax: rows.fax, email: rows.email, place: rows.place, hours: rows.hours },
    tools: {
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
    about: { title: both(m.office_about_title), intro: rows.intro },
    head: head ? person(head) : null,
    hours: {
      title: both(m.office_hours_title),
      tables: rows.schedules.map((table) => ({
        id: newId(table.title.en ?? table.title.fa),
        title: table.title,
        corner: both(m.office_schedule_service),
        columns: table.columns,
        rows: table.rows.map((row) => ({ id: newId(row.label.en ?? row.label.fa), ...row })),
      })),
    },
    faq: {
      title: both(m.office_faq_title),
      entries: rows.faq.map((question) => ({ id: newId(question.question.en ?? question.question.fa), ...question })),
    },
    files: rows.files,
    people: {
      // The head is beside the intro, so the roster is the staff alone.
      title: both(m.office_people_title),
      staff: rows.members.filter((member) => member.role === "staff").map(person),
    },
  };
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
    const [members, links] = await Promise.all([
      db.select().from(officeMember).where(eq(officeMember.officeId, record.id)).orderBy(asc(officeMember.position)),
      db.select().from(officeLink).where(eq(officeLink.officeId, record.id)).orderBy(asc(officeLink.position)),
    ]);

    const document = officeDocument({
      rows: {
        pageId,
        ...record,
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
          photo: member.photoMediaId,
        })),
        links: links.map((link) => ({ ...link, icon: link.icon as OfficeLinkIcon })),
        // Which of the forms library's sections it shows is the developer's, so it comes from the page's code. The
        // library may not even be loaded yet: the seed loads it after the offices.
        files: (stored.initial as Pick<OfficeDocument, "files">).files,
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
