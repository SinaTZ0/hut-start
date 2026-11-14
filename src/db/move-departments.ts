import { randomUUID } from "node:crypto";

import { asc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";

import type * as departmentEe from "#/content/department-ee";
import type * as departmentEeLabs from "#/content/department-ee-labs";
import { storedPage, storedPageIds } from "#/content/pages";
import type { Database } from "#/db/client.server";
import {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
  departmentTrack,
  pageContent,
} from "#/db/schema";
import type { CurriculumFile } from "#/db/schema";
import type { LocalizedText } from "#/lib/localized-text";
import { page, type PageId } from "#/lib/pages";
import type { AcademicRank, Degree, Honorific, LabFileFormat, LabRole, MemberKind } from "#/orpc/department/constants";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";

/*===== Moving Departments to the Store =====*/
// A department whose pages have moved to the content store (`src/content/department-<slug>.ts` and
// `department-<slug>-labs.ts`) still has its rows in the department tables until every department has moved
// (docs/future-plan/flat-pages/plan.md, step 3). Its two documents are built from those rows once, keeping their ids,
// photos and stored files, so what an editor already changed on the server comes along. `seed departments` runs it, on
// a fresh database right after loading the departments and on the server as a deploy step.

/** The department's page and its labs page, with the types their schemas give them. All departments share the shapes. */
export type DepartmentDocument = z.input<typeof departmentEe.schema>;
export type LabsDocument = z.input<typeof departmentEeLabs.schema>;

type Member = DepartmentDocument["members"][number];
type Photo = Member["photo"];
type DocumentFile = DepartmentDocument["documents"]["items"][number]["files"][number];

/** What a department's documents are built from: its rows, or a seed shaped like them. */
export type DepartmentRows = {
  slug: string;
  lede: LocalizedText;
  quote: LocalizedText | null;
  intro: LocalizedText;
  milestones: { on: string; label: LocalizedText }[];
  studentCount: number | null;
  headMemberId: string | null;
  labsIntro: LocalizedText | null;
  members: {
    id: string;
    kind: MemberKind;
    honorific: Honorific | null;
    name: LocalizedText;
    rank: AcademicRank | null;
    jobTitle: LocalizedText | null;
    phone: string | null;
    email: string | null;
    office: LocalizedText | null;
    homepageUrl: string | null;
    scholarUrl: string | null;
    /** A media id. */
    photo: string | null;
    labRole: LabRole | null;
    labNote: LocalizedText | null;
  }[];
  fields: {
    id: string;
    key: string;
    name: LocalizedText;
    summary: LocalizedText;
    tracks: { id: string; degree: Degree; name: LocalizedText; note: LocalizedText | null; files: CurriculumFile[] }[];
  }[];
  labs: { id: string; name: LocalizedText; description: LocalizedText | null; equipment: LocalizedText[] }[];
  labFiles: { id: string; title: LocalizedText; url: string; format: LabFileFormat }[];
  documents: {
    id: string;
    degree: Degree;
    title: LocalizedText;
    note: LocalizedText | null;
    files: CurriculumFile[];
    archived: boolean;
  }[];
};

type Message = (inputs?: Record<string, never>, options?: { locale?: Locale }) => string;

/** A heading in both languages, as the department pages showed it until now. */
function both(text: (locale: Locale) => string): LocalizedText {
  return { fa: text("fa"), en: text("en") };
}

/** Curriculum files as the document types them: their formats were checked when they were stored. */
function documentFiles(list: CurriculumFile[]): DocumentFile[] {
  return list.map((file) => ({ ...file, format: file.format as DocumentFile["format"] }));
}

/**
 * A department's two documents from its rows. Its headings start as the ones every department page had, and its
 * heading as its name in the registry. `newId` names what had no id of its own (a milestone): a uuid on the server, a
 * readable one for a page's starting document.
 */
export function departmentDocuments({
  rows,
  newId = () => randomUUID(),
}: {
  rows: DepartmentRows;
  newId?: (hint: string) => string;
}): { department: DepartmentDocument; labs: LabsDocument } {
  const entry = page(`department-${rows.slug}` as PageId);
  const name = (locale: Locale) => (entry.title as Message)({}, { locale });
  const named = (message: typeof m.labs_title) => both((locale) => message({ name: name(locale) }, { locale }));
  // A department that admits no one (Basic Sciences) teaches subject areas, not fields.
  const admits = rows.fields.some((field) => field.tracks.length > 0);
  const count = rows.fields.length;

  return {
    department: {
      title: both(name),
      lede: rows.lede,
      quote: rows.quote,
      about: { title: both((locale) => m.department_about_title({}, { locale })), intro: rows.intro },
      milestones: rows.milestones
        .toSorted((a, b) => a.on.localeCompare(b.on))
        .map((milestone) => ({ id: newId(milestone.on), ...milestone })),
      studentCount: rows.studentCount,
      headId: rows.headMemberId,
      members: rows.members.map(({ labRole, labNote, photo, ...member }) => ({
        ...member,
        photo: photo as Photo,
        lab: labRole ? { role: labRole, note: labNote } : null,
      })),
      fields: {
        title: both((locale) => (admits ? m.department_fields_title : m.department_areas_title)({}, { locale })),
        lede: both((locale) => (admits ? m.department_fields_lede : m.department_areas_lede)({ count }, { locale })),
        items: rows.fields.map((field) => ({
          ...field,
          tracks: field.tracks.map((track) => ({ ...track, files: documentFiles(track.files) })),
        })),
      },
      faculty: { title: both((locale) => m.department_faculty_title({}, { locale })) },
      labs: { title: both((locale) => m.department_labs_title({}, { locale })) },
      documents: {
        title: both((locale) => m.department_documents_title({}, { locale })),
        items: rows.documents.map((document) => ({ ...document, files: documentFiles(document.files) })),
      },
    },
    labs: {
      title: named(m.labs_title),
      lede: named(m.labs_lede),
      intro: { title: both((locale) => m.labs_intro_title({}, { locale })), text: rows.labsIntro },
      experts: { title: both((locale) => m.labs_experts_title({}, { locale })) },
      labs: { title: both((locale) => m.labs_list_title({}, { locale })), items: rows.labs },
      supervisors: { title: both((locale) => m.labs_supervisors_title({}, { locale })) },
      files: {
        title: both((locale) => m.labs_files_title({}, { locale })),
        items: rows.labFiles.map(({ url, format, ...file }) => ({ ...file, file: { url, format } })),
      },
    },
  };
}

/*===== Move =====*/

/** The stored pages that are departments' own (not their labs pages), by slug. */
function storedDepartments(): { pageId: PageId; labsId: PageId; slug: string }[] {
  return storedPageIds().flatMap((pageId) => {
    const slug = pageId.startsWith("department-") && !pageId.endsWith("-labs") && pageId.slice("department-".length);
    return slug ? [{ pageId: pageId as PageId, labsId: `${pageId}-labs` as PageId, slug }] : [];
  });
}

/** The stored departments whose documents aren't in the store yet. */
export async function unmovedDepartments({
  db,
}: {
  db: Database;
}): Promise<{ pageId: PageId; labsId: PageId; slug: string }[]> {
  const departments = storedDepartments();
  if (departments.length === 0) return [];
  const moved = await db
    .select({ pageId: pageContent.pageId })
    .from(pageContent)
    .where(
      inArray(
        pageContent.pageId,
        departments.map((one) => one.pageId),
      ),
    );
  const done = new Set(moved.map((row) => row.pageId));
  return departments.filter((one) => !done.has(one.pageId));
}

/**
 * Builds the two documents of each stored department that has none yet from its rows, and stores them together with
 * the department's own «last updated». Each is checked against its page's schema first; one that doesn't fit stops the
 * run.
 *
 * @param only Limits the run to these slugs.
 * @returns The slugs moved. A department with no rows (not loaded) is left for its pages' starting documents.
 */
export async function moveDepartments({ db, only = [] }: { db: Database; only?: string[] }): Promise<string[]> {
  const moved: string[] = [];
  for (const { pageId, labsId, slug } of await unmovedDepartments({ db })) {
    if (only.length > 0 && !only.includes(slug)) continue;
    const [record] = await db.select().from(department).where(eq(department.slug, slug));
    const stored = storedPage(pageId);
    const storedLabs = storedPage(labsId);
    if (!record || !stored || !storedLabs) continue;
    const id = record.id;
    const [members, fields, tracks, labs, labFiles, documents] = await Promise.all([
      db
        .select()
        .from(departmentMember)
        .where(eq(departmentMember.departmentId, id))
        .orderBy(asc(departmentMember.position)),
      db
        .select()
        .from(departmentField)
        .where(eq(departmentField.departmentId, id))
        .orderBy(asc(departmentField.position)),
      db
        .select()
        .from(departmentTrack)
        .where(eq(departmentTrack.departmentId, id))
        .orderBy(asc(departmentTrack.position)),
      db.select().from(departmentLab).where(eq(departmentLab.departmentId, id)).orderBy(asc(departmentLab.position)),
      db
        .select()
        .from(departmentLabFile)
        .where(eq(departmentLabFile.departmentId, id))
        .orderBy(asc(departmentLabFile.position)),
      db
        .select()
        .from(departmentDocument)
        .where(eq(departmentDocument.departmentId, id))
        .orderBy(asc(departmentDocument.position)),
    ]);

    const built = departmentDocuments({
      rows: {
        ...record,
        members: members.map((member) => ({
          id: member.id,
          kind: member.kind as MemberKind,
          honorific: member.honorific as Honorific | null,
          name: member.name,
          rank: member.rank as AcademicRank | null,
          jobTitle: member.jobTitle,
          phone: member.phone,
          email: member.email,
          office: member.office,
          homepageUrl: member.homepageUrl,
          scholarUrl: member.scholarUrl,
          photo: member.photoMediaId,
          labRole: member.labRole as LabRole | null,
          labNote: member.labNote,
        })),
        fields: fields.map((field) => ({
          id: field.id,
          key: field.key,
          name: field.name,
          summary: field.summary,
          tracks: tracks
            .filter((track) => track.fieldId === field.id)
            .map((track) => ({
              id: track.id,
              degree: track.degree as Degree,
              name: track.name,
              note: track.note,
              files: track.files,
            })),
        })),
        labs: labs.map((lab) => ({
          id: lab.id,
          name: lab.name,
          description: lab.description,
          equipment: lab.equipment,
        })),
        labFiles: labFiles.map((file) => ({
          id: file.id,
          title: file.title,
          url: file.url,
          format: file.format as LabFileFormat,
        })),
        documents: documents.map((document) => ({
          id: document.id,
          degree: document.degree as Degree,
          title: document.title,
          note: document.note,
          files: document.files,
          archived: document.archived,
        })),
      },
    });
    for (const [documentId, schema, document] of [
      [pageId, stored.schema, built.department],
      [labsId, storedLabs.schema, built.labs],
    ] as const) {
      const checked = schema.safeParse(document);
      if (!checked.success) throw new Error(`${documentId} doesn't fit its page's document: ${checked.error.message}`);
    }
    await db.insert(pageContent).values([
      { pageId, content: built.department, updatedAt: record.updatedAt },
      { pageId: labsId, content: built.labs, updatedAt: record.updatedAt },
    ]);
    moved.push(slug);
  }
  return moved;
}

/** A department's two documents, for replacing it: their photos and files are the caller's to delete. */
export function clearDepartmentDocuments({
  db,
  slug,
}: {
  db: Database;
  slug: string;
}): Promise<{ pageId: string; content: unknown }[]> {
  return db
    .delete(pageContent)
    .where(inArray(pageContent.pageId, [`department-${slug}`, `department-${slug}-labs`]))
    .returning({ pageId: pageContent.pageId, content: pageContent.content });
}
