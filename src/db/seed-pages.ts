import { storedPage } from "#/content/pages";
import { db } from "#/db/client.server";
import { calendarSemester } from "#/db/pages/calendar";
import { directory } from "#/db/pages/directory";
import { library as forms } from "#/db/pages/library";
import { officeFiles } from "#/db/pages/office-files";
import {
  directoryEntry,
  directoryUnit,
  libraryDocument,
  libraryGroup,
  librarySection,
  semester,
  semesterDate,
  semesterRule,
} from "#/db/schema";
import { normalizePersianText } from "#/lib/persian-text";
import { jalaliToIso } from "#/lib/university/semester";

/*===== Seed Pages =====*/
// Loads the old site's content that isn't a page of its own (`src/db/pages/`): the forms library, with the files the
// offices' pages show, the phone book and the academic calendar. The pages themselves are in the content store
// (`src/content/`).
// `pnpm db:seed:pages`, or in production `deploy/deploy.sh seed pages`.
//
// A part that already has rows is skipped, so an editor's changes are never overwritten; the library only adds what's
// missing (a section added to the seed since). `--replace` deletes a part first and loads it again; name parts after it
// to limit the run: `-- --replace library`. Once loaded, the phone book is the admin's (`/admin/phonebook`,
// docs/frontend/phonebook.md): `--replace phonebook` deletes their edits. So are the semesters (`/admin/calendar`,
// docs/frontend/calendar.md): `--replace calendar` deletes every semester the admin added or changed.

// The forms page's sections, then the offices' files, in the order the old subsites had them.
const library = [...forms, ...officeFiles];

/*===== Phone Book =====*/
async function seedPhonebook(): Promise<string> {
  await db.transaction(async (tx) => {
    for (const [position, unit] of directory.entries()) {
      const [row] = await tx
        .insert(directoryUnit)
        .values({ key: unit.key, group: unit.group, name: unit.name, position })
        .returning({ id: directoryUnit.id });
      if (!row) throw new Error(`Inserting the unit ${unit.key} returned no row`);

      await tx.insert(directoryEntry).values(
        unit.entries.map((entry, index) => ({
          unitId: row.id,
          name: { ...entry.name, fa: normalizePersianText(entry.name.fa) },
          role: entry.role,
          extensions: entry.extensions,
          position: index,
        })),
      );
    }
  });
  return `${directory.reduce((sum, unit) => sum + unit.entries.length, 0)} lines`;
}

/*===== Calendar =====*/
async function seedCalendar(): Promise<string> {
  const seed = calendarSemester;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(semester)
      .values({
        name: seed.name,
        code: seed.code,
        entryYears: seed.entryYears,
        sourceHref: seed.sourceHref,
        current: true,
      })
      .returning({ id: semester.id });
    if (!row) throw new Error(`Inserting the semester ${seed.code} returned no row`);

    const rules = await tx
      .insert(semesterRule)
      .values(seed.rules.map((rule, position) => ({ semesterId: row.id, text: rule.text, position })))
      .returning({ id: semesterRule.id, position: semesterRule.position });
    const ruleId = (key: string | undefined) => {
      if (!key) return null;
      const position = seed.rules.findIndex((rule) => rule.key === key);
      return rules.find((rule) => rule.position === position)?.id ?? null;
    };

    await tx.insert(semesterDate).values(
      seed.dates.map((date, position) => ({
        semesterId: row.id,
        key: date.key,
        label: date.label,
        kind: date.kind,
        entryYears: date.entryYears ?? [],
        ruleId: ruleId(date.rule),
        start: jalaliToIso(date.start),
        end: date.end ? jalaliToIso(date.end) : null,
        milestone: date.milestone ?? false,
        position,
      })),
    );
  });
  return `term ${seed.code}, ${seed.dates.length} dates and ${seed.rules.length} rules`;
}

/*===== Library =====*/
/** The sections in the seed that aren't stored: all of them on a first run, then the ones added since. */
async function missingSections() {
  const stored = new Set((await db.select({ key: librarySection.key }).from(librarySection)).map((row) => row.key));
  return library.filter((section) => !stored.has(section.key));
}

/**
 * The section keys a page's starting document shows. A page shows only the sections its document names, so a section
 * meant for one it doesn't name would be loaded and never seen.
 */
function pageFiles(pageId: string): string[] {
  const initial = storedPage(pageId)?.initial as { files?: string[] } | undefined;
  return initial?.files ?? [];
}

async function seedLibrary(): Promise<string> {
  const missing = new Set((await missingSections()).map((section) => section.key));
  let count = 0;
  await db.transaction(async (tx) => {
    for (const [position, section] of library.entries()) {
      if (!missing.has(section.key)) continue;
      const pageId = section.page ?? null;
      if (pageId && !pageFiles(pageId).includes(section.key)) {
        throw new Error(`The section ${section.key} is for ${pageId}, whose document doesn't name it in its files`);
      }

      const [row] = await tx
        .insert(librarySection)
        .values({ key: section.key, pageId, icon: section.icon, title: section.title, position })
        .returning({ id: librarySection.id });
      if (!row) throw new Error(`Inserting the section ${section.key} returned no row`);

      for (const [groupPosition, group] of section.groups.entries()) {
        const [groupRow] = await tx
          .insert(libraryGroup)
          .values({ sectionId: row.id, title: group.title, position: groupPosition })
          .returning({ id: libraryGroup.id });
        if (!groupRow) throw new Error(`Inserting a group of ${section.key} returned no row`);

        await tx
          .insert(libraryDocument)
          .values(group.documents.map((document, index) => ({ groupId: groupRow.id, ...document, position: index })));
        count += group.documents.length;
      }
    }
  });
  return `${count} files`;
}

/*===== Parts =====*/
type Part = { has: () => Promise<boolean>; clear: () => Promise<void>; seed: () => Promise<string> };

const PARTS: Record<string, Part> = {
  library: {
    has: async () => (await missingSections()).length === 0,
    // Groups and files go with their section (cascade).
    clear: async () => void (await db.delete(librarySection)),
    seed: seedLibrary,
  },
  phonebook: {
    has: async () => (await db.select({ id: directoryUnit.id }).from(directoryUnit).limit(1)).length > 0,
    // Entries go with their unit (cascade).
    clear: async () => void (await db.delete(directoryUnit)),
    seed: seedPhonebook,
  },
  calendar: {
    has: async () => (await db.select({ id: semester.id }).from(semester).limit(1)).length > 0,
    // Dates and rules go with their semester (cascade).
    clear: async () => void (await db.delete(semester)),
    seed: seedCalendar,
  },
};

/*===== Run =====*/
const args = process.argv.slice(2);
const replace = args.includes("--replace");
const only = args.filter((arg) => !arg.startsWith("--"));

for (const unknown of only.filter((name) => !(name in PARTS))) {
  throw new Error(`Unknown part ${unknown}; the parts are ${Object.keys(PARTS).join(", ")}.`);
}

for (const [name, part] of Object.entries(PARTS)) {
  if (only.length > 0 && !only.includes(name)) continue;

  if (await part.has()) {
    if (!replace) {
      console.info(`Skipped ${name}: it has rows. Pass --replace to load it again.`);
      continue;
    }
    await part.clear();
  }
  console.info(`Seeded ${name}: ${await part.seed()}.`);
}

await db.$client.end();
