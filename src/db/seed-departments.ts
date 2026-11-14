import { and, eq } from "drizzle-orm";

import { db } from "#/db/client.server";
import type { Database } from "#/db/client.server";
import { bme } from "#/db/departments/bme";
import { bs } from "#/db/departments/bs";
import { ce } from "#/db/departments/ce";
import { chem } from "#/db/departments/chem";
import { ee } from "#/db/departments/ee";
import { departmentLabs, type LabsSeed } from "#/db/departments/labs";
import { materials } from "#/db/departments/materials";
import { mech } from "#/db/departments/mech";
import { mining } from "#/db/departments/mining";
import {
  department,
  departmentDocument,
  departmentField,
  departmentLab,
  departmentLabFile,
  departmentMember,
  departmentTrack,
} from "#/db/schema";
import type { CurriculumFile, DepartmentMilestone } from "#/db/schema";
import { FIRST_FILE_TITLE } from "#/lib/content/field";
import type { LocalizedText } from "#/lib/localized-text";
import { normalizePersianText } from "#/lib/persian-text";
import {
  type AcademicRank,
  type Degree,
  DOCUMENT_FORMATS,
  type DocumentFormat,
  type Honorific,
  LAB_FILE_FORMATS,
  type MemberKind,
} from "#/orpc/department/constants";
import { storedPage } from "#/content/pages";
import { clearDepartmentDocuments, moveDepartments } from "#/db/move-departments";
import { copyFile, formatInUrl, uploadPhoto, systemUser } from "#/db/seed-media";
import { contentAssets } from "#/orpc/page/mapper";
import { discardFile, isStoredFile } from "#/lib/stored-file.server";
import { attachMedia, deleteMedia } from "#/orpc/media/service";

/*===== Seed Departments =====*/
// Loads the departments' pages from `src/db/departments/`: `pnpm db:seed:departments`, or in production
// `deploy/deploy.sh seed departments`. Every media row names its uploader, so the photos are uploaded as a system user
// the seed creates (see `systemUser`).
//
// A department that already exists is skipped, so the editor's changes are never overwritten. `--replace` deletes it
// first (its photos and files too) and loads it again; name slugs after it to limit the run: `-- --replace ee`.
//
// Either way, its files still linked on the old sites are then copied into the app's storage, leaving everything else
// alone. One that can't be copied stays a link and is listed at the end, and the next run tries it again.
//
// A department whose pages have moved to the content store then gets its two documents built from its rows
// (`src/db/move-departments.ts`), the first time this runs after the move; `--replace` deletes them with the rows.

/*===== Types =====*/
export type DepartmentSeed = {
  slug: string;
  name: LocalizedText;
  lede: LocalizedText;
  quote?: LocalizedText;
  /** Paragraphs separated by a blank line. */
  intro: LocalizedText;
  milestones: DepartmentMilestone[];
  foundedOn?: string;
  studentCount?: number;
  members: {
    kind: MemberKind;
    /** The department's head; at most one. */
    head?: boolean;
    honorific?: Honorific;
    name: LocalizedText;
    rank?: AcademicRank;
    jobTitle?: LocalizedText;
    phone?: string;
    email?: string;
    office?: LocalizedText;
    homepageUrl?: string;
    scholarUrl?: string;
    /** Downloaded and stored as a `portrait` media. */
    photoUrl?: string;
  }[];
  fields: {
    key: string;
    name: LocalizedText;
    summary: LocalizedText;
    tracks: { degree: Degree; name: LocalizedText; note?: LocalizedText; planUrl?: string; chartUrl?: string }[];
  }[];
  labs: LocalizedText[];
  documents: { degree: Degree; title: LocalizedText; url: string; format: DocumentFormat; archived?: boolean }[];
};

const DEPARTMENTS: DepartmentSeed[] = [ee, ce, mech, bme, materials, chem, mining, bs];

/*===== Labs =====*/
/** A name as the lab pages and the department pages both write it: no ZWNJs or spaces, Persian letters. */
function nameKey(name: string): string {
  return normalizePersianText(name).replace(/[\s‌]/g, "");
}

/**
 * The department's members followed by the lab pages' people who aren't among them, added as staff: everyone the
 * department's page and its labs page show, in one list.
 */
function allMembers(seed: DepartmentSeed): DepartmentSeed["members"] {
  const labs = departmentLabs[seed.slug];
  const known = new Set(seed.members.map((member) => nameKey(member.name.fa)));
  const extras = (labs?.people ?? [])
    .filter((person) => !known.has(nameKey(person.name.fa)))
    .map((person) => ({
      kind: "staff" as const,
      honorific: person.honorific,
      name: person.name,
      jobTitle:
        person.role === "expert"
          ? { fa: "کارشناس آزمایشگاه", en: "Lab expert" }
          : { fa: "سرپرست آزمایشگاه", en: "Lab supervisor" },
      phone: person.phone,
      email: person.email,
      photoUrl: person.photoUrl,
    }));
  return [...seed.members, ...extras];
}

/** A member's part on the labs page, from the lab people with the same name. */
function labPart({ labs, name }: { labs: LabsSeed | undefined; name: LocalizedText }) {
  const person = labs?.people.find((candidate) => nameKey(candidate.name.fa) === nameKey(name.fa));
  return { labRole: person?.role ?? null, labNote: person?.note ?? null };
}

/*===== Files =====*/

function linkedFile(url: string | undefined, title: LocalizedText): CurriculumFile[] {
  return url ? [{ title, url, format: formatInUrl(url) ?? DOCUMENT_FORMATS[0] }] : [];
}

/**
 * A track's files. A bachelor's track gets none: the data names the chart it follows, but every one of those is among
 * the department's bachelor's rows too, and listing it again would show it twice.
 */
function trackFiles(track: DepartmentSeed["fields"][number]["tracks"][number]): CurriculumFile[] {
  if (track.degree !== "msc") return [];
  return [
    ...linkedFile(track.planUrl, { fa: "برنامه درسی", en: "Curriculum" }),
    ...linkedFile(track.chartUrl, { fa: "چارت", en: "Course chart" }),
  ];
}

type StoredInRow = {
  name: string;
  files: CurriculumFile[];
  /** Saves the row's files, unless they changed meanwhile. Returns whether it did. */
  save: (files: CurriculumFile[]) => Promise<boolean>;
};

/** A department's rows that hold a list of files. */
async function curriculumRows(departmentId: string): Promise<StoredInRow[]> {
  const documents = await db.select().from(departmentDocument).where(eq(departmentDocument.departmentId, departmentId));
  const tracks = await db.select().from(departmentTrack).where(eq(departmentTrack.departmentId, departmentId));

  return [
    ...documents.map((row) => ({
      name: row.title.fa,
      files: row.files,
      save: async (files: CurriculumFile[]) => {
        const saved = await db
          .update(departmentDocument)
          .set({ files })
          .where(and(eq(departmentDocument.id, row.id), eq(departmentDocument.files, row.files)))
          .returning({ id: departmentDocument.id });
        return saved.length > 0;
      },
    })),
    ...tracks.map((row) => ({
      name: row.name.fa,
      files: row.files,
      save: async (files: CurriculumFile[]) => {
        const saved = await db
          .update(departmentTrack)
          .set({ files })
          .where(and(eq(departmentTrack.id, row.id), eq(departmentTrack.files, row.files)))
          .returning({ id: departmentTrack.id });
        return saved.length > 0;
      },
    })),
  ];
}

/**
 * Copies a department's files still linked on the old sites into storage. «Last updated» stays: the page shows the same
 * files.
 *
 * @returns The ones that couldn't be copied, which stay links.
 */
async function moveFiles(departmentId: string): Promise<{ moved: number; failed: string[] }> {
  let moved = 0;
  const failed: string[] = [];

  /*------ Rows with a list ------*/
  for (const row of await curriculumRows(departmentId)) {
    const copied: string[] = [];
    const files: CurriculumFile[] = [];
    for (const file of row.files) {
      const name = `${row.name} - ${file.title.fa}`;
      const stored = isStoredFile(file.url)
        ? null
        : await copyFile({ url: file.url, name, format: file.format, formats: DOCUMENT_FORMATS });
      if (stored?.kind === "invalid") failed.push(`${name} (${stored.message}): ${file.url}`);
      if (stored?.kind === "ok") copied.push(stored.key);
      files.push(stored?.kind === "ok" ? { ...file, url: stored.key, format: stored.format } : file);
    }
    if (copied.length === 0) continue;
    if (await row.save(files)) moved += copied.length;
    else for (const key of copied) await discardFile(key);
  }

  /*------ Labs files ------*/
  const labFiles = await db.select().from(departmentLabFile).where(eq(departmentLabFile.departmentId, departmentId));
  for (const row of labFiles) {
    if (isStoredFile(row.url)) continue;
    const name = row.title.fa;
    const stored = await copyFile({ url: row.url, name, format: row.format, formats: LAB_FILE_FORMATS });
    if (stored.kind === "invalid") {
      failed.push(`${name} (${stored.message}): ${row.url}`);
      continue;
    }
    const saved = await db
      .update(departmentLabFile)
      .set({ url: stored.key, format: stored.format })
      .where(and(eq(departmentLabFile.id, row.id), eq(departmentLabFile.url, row.url)))
      .returning({ id: departmentLabFile.id });
    if (saved.length > 0) moved += 1;
    else await discardFile(stored.key);
  }

  return { moved, failed };
}

/*===== Remove =====*/
/** Deletes a department, its rows (cascade) and then its photos and stored files. */
async function removeDepartment({ slug }: { slug: string }): Promise<void> {
  // Its moved pages' documents go too, with what was uploaded to them since the move.
  const documents = await clearDepartmentDocuments({ db, slug });
  const fromDocuments = documents.flatMap(({ pageId, content }) => {
    const schema = storedPage(pageId)?.schema;
    return schema ? [contentAssets({ schema, content })] : [];
  });
  const [record] = await db.select({ id: department.id }).from(department).where(eq(department.slug, slug));
  if (!record) return;

  const photos = await db
    .select({ id: departmentMember.photoMediaId })
    .from(departmentMember)
    .where(eq(departmentMember.departmentId, record.id));
  const rows = await curriculumRows(record.id);
  const labFiles = await db.select().from(departmentLabFile).where(eq(departmentLabFile.departmentId, record.id));
  await db.delete(department).where(eq(department.id, record.id));

  const mediaIds = new Set([
    ...photos.flatMap(({ id }) => (id ? [id] : [])),
    ...fromDocuments.flatMap((assets) => [...assets.mediaIds]),
  ]);
  const files = new Set([
    ...[...rows.flatMap((row) => row.files), ...labFiles].map(({ url }) => url),
    ...fromDocuments.flatMap((assets) => [...assets.files]),
  ]);
  for (const mediaId of mediaIds) await deleteMedia({ db, mediaId });
  for (const url of files) await discardFile(url);
}

/*===== Insert =====*/
/**
 * Writes one department and everything on its page in one transaction, claiming the uploaded photos in it. If it
 * fails, the photos stay unattached and the media cleanup deletes them.
 */
async function insertDepartment({
  tx,
  seed,
  photos,
  uploader,
}: {
  tx: Database;
  seed: DepartmentSeed;
  photos: (string | null)[];
  uploader: string;
}): Promise<void> {
  const labs = departmentLabs[seed.slug];

  /*------ Department ------*/
  const [record] = await tx
    .insert(department)
    .values({
      slug: seed.slug,
      name: seed.name,
      lede: seed.lede,
      quote: seed.quote,
      intro: seed.intro,
      milestones: seed.milestones,
      foundedOn: seed.foundedOn,
      studentCount: seed.studentCount,
      labsIntro: labs?.intro,
    })
    .returning({ id: department.id });
  if (!record) throw new Error(`Inserting ${seed.slug} returned no row`);
  const departmentId = record.id;

  /*------ Members ------*/
  for (const [position, member] of allMembers(seed).entries()) {
    const photoMediaId = photos[position] ?? null;
    if (photoMediaId) {
      const attached = await attachMedia({ db: tx, mediaId: photoMediaId, kind: "portrait", userId: uploader });
      if (attached.kind !== "ok") throw new Error(`Could not attach the photo of ${member.name.fa}`);
    }

    const [row] = await tx
      .insert(departmentMember)
      .values({
        departmentId,
        kind: member.kind,
        honorific: member.honorific,
        name: member.name,
        rank: member.rank,
        jobTitle: member.jobTitle,
        phone: member.phone,
        email: member.email,
        office: member.office,
        homepageUrl: member.homepageUrl,
        scholarUrl: member.scholarUrl,
        photoMediaId,
        ...labPart({ labs, name: member.name }),
        position,
      })
      .returning({ id: departmentMember.id });
    if (member.head && row)
      await tx.update(department).set({ headMemberId: row.id }).where(eq(department.id, departmentId));
  }

  /*------ Fields and Tracks ------*/
  let trackPosition = 0;
  for (const [position, field] of seed.fields.entries()) {
    const [row] = await tx
      .insert(departmentField)
      .values({ departmentId, key: field.key, name: field.name, summary: field.summary, position })
      .returning({ id: departmentField.id });
    if (!row) throw new Error(`Inserting the field ${field.key} returned no row`);

    for (const track of field.tracks) {
      await tx.insert(departmentTrack).values({
        departmentId,
        fieldId: row.id,
        degree: track.degree,
        name: track.name,
        note: track.note,
        files: trackFiles(track),
        position: trackPosition++,
      });
    }
  }

  /*------ Labs and Files ------*/
  // The labs page's list, when the department has one, is fuller than the department page's names.
  const labRows = labs
    ? labs.labs.map((lab, position) => ({
        departmentId,
        name: lab.name,
        description: lab.description && { ...lab.description, fa: normalizePersianText(lab.description.fa) },
        equipment: (lab.equipment ?? []).map((item) => ({ ...item, fa: normalizePersianText(item.fa) })),
        position,
      }))
    : seed.labs.map((name, position) => ({ departmentId, name, position }));
  if (labRows.length > 0) await tx.insert(departmentLab).values(labRows);
  if (labs && labs.files.length > 0) {
    await tx
      .insert(departmentLabFile)
      .values(labs.files.map((file, position) => ({ departmentId, ...file, position })));
  }
  if (seed.documents.length > 0) {
    await tx.insert(departmentDocument).values(
      seed.documents.map((document, position) => ({
        departmentId,
        degree: document.degree,
        title: document.title,
        archived: document.archived,
        files: [{ title: FIRST_FILE_TITLE, url: document.url, format: document.format }],
        position,
      })),
    );
  }
}

/*===== Run =====*/
const args = process.argv.slice(2);
const replace = args.includes("--replace");
const only = args.filter((arg) => !arg.startsWith("--"));

const system = await systemUser();
const notMoved: string[] = [];

for (const seed of DEPARTMENTS) {
  if (only.length > 0 && !only.includes(seed.slug)) continue;

  const [existing] = await db.select({ id: department.id }).from(department).where(eq(department.slug, seed.slug));
  if (existing && !replace) {
    console.info(`Skipped ${seed.slug}: it exists. Pass --replace to load it again.`);
  } else {
    if (existing) await removeDepartment({ slug: seed.slug });

    // Downloads and uploads happen before the transaction, so it doesn't hold a connection open over the network.
    const photos: (string | null)[] = [];
    for (const member of allMembers(seed)) {
      photos.push(member.photoUrl ? await uploadPhoto({ url: member.photoUrl, uploader: system.id }) : null);
    }

    await db.transaction((tx) => insertDepartment({ tx, seed, photos, uploader: system.id }));
    console.info(`Seeded ${seed.slug}: ${photos.filter(Boolean).length} photos.`);
  }

  const [record] = await db.select({ id: department.id }).from(department).where(eq(department.slug, seed.slug));
  if (!record) throw new Error(`${seed.slug} isn't there after seeding it`);
  const { moved, failed } = await moveFiles(record.id);
  notMoved.push(...failed);
  if (moved > 0) console.info(`Moved ${moved} files of ${seed.slug} into storage.`);

  // After the files, so the documents name the stored copies.
  for (const slug of await moveDepartments({ db, only: [seed.slug] })) {
    console.info(`Moved ${slug} to the content store.`);
  }
}

if (notMoved.length > 0) {
  console.warn(`These files stay links, for an admin to upload again or delete:\n${notMoved.join("\n")}`);
}

await db.$client.end();
