import { asc, eq, inArray, isNull } from "drizzle-orm";

import type { Database } from "#/db/client.server";
import { libraryDocument, libraryGroup, librarySection } from "#/db/schema";

/*===== Types =====*/
export type LibrarySectionRecord = typeof librarySection.$inferSelect;
export type LibraryGroupRecord = typeof libraryGroup.$inferSelect;
export type LibraryDocumentRecord = typeof libraryDocument.$inferSelect;

/*===== Reads =====*/
/** Which sections: one office's, the forms page's (`officeId: null`), or the ones a stored page names by key. */
export type SectionScope = { officeId: string | null } | { keys: string[] };

/** The sections in `scope`, in order. */
export function findSections({ db, scope }: { db: Database; scope: SectionScope }): Promise<LibrarySectionRecord[]> {
  if ("keys" in scope && scope.keys.length === 0) return Promise.resolve([]);
  const where =
    "keys" in scope
      ? inArray(librarySection.key, scope.keys)
      : scope.officeId === null
        ? isNull(librarySection.officeId)
        : eq(librarySection.officeId, scope.officeId);
  return db.select().from(librarySection).where(where).orderBy(asc(librarySection.position));
}

export function findGroups({ db, sectionIds }: { db: Database; sectionIds: string[] }): Promise<LibraryGroupRecord[]> {
  if (sectionIds.length === 0) return Promise.resolve([]);
  return db
    .select()
    .from(libraryGroup)
    .where(inArray(libraryGroup.sectionId, sectionIds))
    .orderBy(asc(libraryGroup.position));
}

export function findDocuments({
  db,
  groupIds,
}: {
  db: Database;
  groupIds: string[];
}): Promise<LibraryDocumentRecord[]> {
  if (groupIds.length === 0) return Promise.resolve([]);
  return db
    .select()
    .from(libraryDocument)
    .where(inArray(libraryDocument.groupId, groupIds))
    .orderBy(asc(libraryDocument.position));
}
