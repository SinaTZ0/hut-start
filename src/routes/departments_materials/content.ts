import type { z } from "zod";

import { schema } from "#/content/department-materials";
import { schema as labsSchema } from "#/content/department-materials-labs";
import { contentAt, type PublicContent } from "#/lib/content/path";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";

/*===== The Department's Documents =====*/
// Its page's schema is `src/content/department-materials.ts`; its labs page's, whose labs this page lists, is
// `department-materials-labs.ts`. An edit names the document it writes, not the page it's made on.

export const PAGE_ID = "department-materials";

export const LABS_ID = "department-materials-labs";

/** The department's slug: its drawings' folder and the URL segment. */
export const SLUG = "materials";

export const at = contentAt({ page: PAGE_ID, schema });

export const labsAt = contentAt({ page: LABS_ID, schema: labsSchema });

export type DepartmentContent = PublicContent<z.infer<typeof schema>>;

export type LabsContent = PublicContent<z.infer<typeof labsSchema>>;

export type Member = DepartmentContent["members"][number];

export type Field = DepartmentContent["fields"]["items"][number];

export type Track = Field["tracks"][number];

export type CurriculumRow = DepartmentContent["documents"]["items"][number];

/** Where a member is in the document. */
export type MemberPath = `members[id=${string}]`;

export const memberPath = (member: Member): MemberPath => `members[id=${member.id}]`;

/*===== People =====*/

/** Where a member's rank sorts; members without one come last. */
function rankIndex(member: Member): number {
  return member.rank ? ACADEMIC_RANKS.indexOf(member.rank) : ACADEMIC_RANKS.length;
}

/**
 * The department's people as the page shows them: the faculty highest rank first (the editor's order within a rank),
 * the staff, and the head, who is one of the faculty.
 */
export function departmentPeople(content: DepartmentContent): {
  faculty: Member[];
  staff: Member[];
  head: Member | null;
} {
  return {
    // `toSorted` is stable, so the editor's order holds within each rank.
    faculty: content.members
      .filter((member) => member.kind === "faculty")
      .toSorted((a, b) => rankIndex(a) - rankIndex(b)),
    staff: content.members.filter((member) => member.kind === "staff"),
    head: content.members.find((member) => member.id === content.headId) ?? null,
  };
}

/*===== Degrees =====*/
/**
 * Whether the department admits students to a degree of its own. One that doesn't (Basic Sciences) only teaches other
 * programmes' courses: its fields are subject areas, with no degree rows to show.
 */
export function admitsStudents(fields: Field[]): boolean {
  return fields.some((field) => field.tracks.length > 0);
}

/*===== Dates =====*/
/** An ISO date (`2006-09-23`) at midday UTC, so formatting it in any time zone keeps the day. */
export function isoToDate(value: string): Date {
  return new Date(`${value}T12:00:00Z`);
}
