import type { z } from "zod";

import { schema as departmentSchema } from "#/content/department-materials";
import { schema } from "#/content/department-materials-labs";
import { contentAt, type PublicContent } from "#/lib/content/path";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";

/*===== The Labs Page's Documents =====*/
// Its schema is `src/content/department-materials-labs.ts`. Its people are the department's (`department-materials.ts`, each member's
// `lab`), so an edit to one of them writes the department's document. An edit names the document it writes, not the
// page it's made on.

export const PAGE_ID = "department-materials-labs";

export const DEPARTMENT_ID = "department-materials";

/** The department's slug: its drawings' folder and the URL segment. */
export const SLUG = "materials";

export const at = contentAt({ page: PAGE_ID, schema });

export const departmentAt = contentAt({ page: DEPARTMENT_ID, schema: departmentSchema });

export type LabsContent = PublicContent<z.infer<typeof schema>>;

export type DepartmentContent = PublicContent<z.infer<typeof departmentSchema>>;

export type Lab = LabsContent["labs"]["items"][number];

type Member = DepartmentContent["members"][number];

/** One of the department's people with a part on the labs page. */
export type LabMember = Member & { lab: NonNullable<Member["lab"]> };

/** Where a member's rank sorts; members without one come last. */
const rankIndex = (member: Member) => (member.rank ? ACADEMIC_RANKS.indexOf(member.rank) : ACADEMIC_RANKS.length);

/** The people with a part on the labs page, in the department page's order. */
export function labPeople(content: DepartmentContent): { supervisors: LabMember[]; experts: LabMember[] } {
  // As the department page lists them: the faculty highest rank first (stable, so the editor's order within a rank),
  // then the staff.
  const people = [
    ...content.members.filter((member) => member.kind === "faculty").toSorted((a, b) => rankIndex(a) - rankIndex(b)),
    ...content.members.filter((member) => member.kind === "staff"),
  ].filter((member): member is LabMember => member.lab !== null);
  return {
    supervisors: people.filter((member) => member.lab.role === "supervisor"),
    experts: people.filter((member) => member.lab.role === "expert"),
  };
}
