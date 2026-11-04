import { oc } from "@orpc/contract";
import { z } from "zod";

import {
  ACADEMIC_RANKS,
  DEGREES,
  DEPARTMENT_EDIT_TARGETS,
  DOCUMENT_FORMATS,
  HONORIFICS,
  LAB_FILE_FORMATS,
  LAB_ROLES,
  MEMBER_KINDS,
} from "#/orpc/department/constants";
import { commonErrors, errorDataSchema } from "#/orpc/errors";
import { mediaSchema } from "#/orpc/media/contract";
import { authErrors, roleErrors } from "#/orpc/middleware/auth/auth.errors";

/*===== Schemas =====*/
// Text arrives in the request's locale (`localize`), falling back to Persian where no translation exists yet. The query
// key doesn't name the locale, which is safe because changing language loads the page again (docs/frontend/i18n.md).

export const departmentMemberSchema = z.object({
  id: z.string(),
  kind: z.enum(MEMBER_KINDS),
  honorific: z.enum(HONORIFICS).nullable(),
  name: z.string(),
  rank: z.enum(ACADEMIC_RANKS).nullable(),
  jobTitle: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  office: z.string().nullable(),
  homepageUrl: z.string().nullable(),
  scholarUrl: z.string().nullable(),
  /** A `portrait` media. */
  photo: mediaSchema.nullable(),
  /** Their part on the labs page, if any, and what they look after there. */
  labRole: z.enum(LAB_ROLES).nullable(),
  labNote: z.string().nullable(),
});

export type DepartmentMember = z.infer<typeof departmentMemberSchema>;

export const departmentTrackSchema = z.object({
  id: z.string(),
  degree: z.enum(DEGREES),
  name: z.string(),
  note: z.string().nullable(),
  planUrl: z.string().nullable(),
  chartUrl: z.string().nullable(),
});

export type DepartmentTrack = z.infer<typeof departmentTrackSchema>;

export const departmentFieldSchema = z.object({
  id: z.string(),
  /** Names the field's drawing. */
  key: z.string(),
  name: z.string(),
  summary: z.string(),
  tracks: z.array(departmentTrackSchema),
});

export type DepartmentField = z.infer<typeof departmentFieldSchema>;

export const departmentDocumentSchema = z.object({
  id: z.string(),
  degree: z.enum(DEGREES),
  title: z.string(),
  url: z.string(),
  format: z.enum(DOCUMENT_FORMATS),
  archived: z.boolean(),
});

export type DepartmentDocument = z.infer<typeof departmentDocumentSchema>;

export const departmentSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  lede: z.string(),
  quote: z.string().nullable(),
  /** The intro's paragraphs. */
  intro: z.array(z.string()),
  /** Oldest first; `on` is an ISO date. */
  milestones: z.array(z.object({ on: z.iso.date(), label: z.string() })),
  studentCount: z.number().int().nullable(),
  /** The last change to the department or anything on its page. */
  updatedAt: z.date(),
  head: departmentMemberSchema.nullable(),
  /** Highest rank first, then in the editor's order. The head is among them. */
  faculty: z.array(departmentMemberSchema),
  staff: z.array(departmentMemberSchema),
  fields: z.array(departmentFieldSchema),
  /** The labs page's introduction, in paragraphs; empty when the department has no labs page. */
  labsIntro: z.array(z.string()),
  labs: z.array(
    z.object({ id: z.string(), name: z.string(), description: z.string().nullable(), equipment: z.array(z.string()) }),
  ),
  labFiles: z.array(z.object({ id: z.string(), title: z.string(), url: z.string(), format: z.enum(LAB_FILE_FORMATS) })),
  documents: z.array(departmentDocumentSchema),
});

export type Department = z.infer<typeof departmentSchema>;

export const departmentSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  updatedAt: z.date(),
  /** In the editor's order; `key` names the field's drawing. */
  fields: z.array(z.object({ key: z.string(), name: z.string() })),
  facultyCount: z.number().int(),
  labCount: z.number().int(),
});

export type DepartmentSummary = z.infer<typeof departmentSummarySchema>;

// Structure only. An unknown or malformed slug is a `NOT_FOUND`, decided by the service.
const getDepartmentInputSchema = z.strictObject({ slug: z.string() });

// Structure only. Clean-up, limits and what may be emptied are decided by the service, per target.
const editDepartmentFieldInputSchema = z.strictObject({
  target: z.enum(DEPARTMENT_EDIT_TARGETS),
  /** The row the target's text is on: the department's, or the member's, field's, lab's or document's. */
  id: z.uuid(),
  value: z.string(),
});

const addDepartmentLabInputSchema = z.strictObject({ departmentId: z.uuid(), name: z.string() });

const removeDepartmentLabInputSchema = z.strictObject({ id: z.uuid() });

/*===== Errors =====*/
const notFoundErrors = {
  NOT_FOUND: { message: "Department not found.", data: errorDataSchema },
};

/*===== Procedures =====*/
export const getDepartmentContract = oc
  .errors({ ...commonErrors, ...notFoundErrors })
  .input(getDepartmentInputSchema)
  .output(departmentSchema);

/** Every department with a page, for the sitemap and the departments index. */
export const listDepartmentsContract = oc.errors(commonErrors).output(z.array(departmentSummarySchema));

/** Changes one text or the student count, in the request's locale. Admin only. */
export const editDepartmentFieldContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(editDepartmentFieldInputSchema)
  .output(z.void());

/** Adds a lab at the end of the list. Admin only. */
export const addDepartmentLabContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(addDepartmentLabInputSchema)
  .output(z.void());

/** Deletes a lab, with its description and equipment. Admin only. */
export const removeDepartmentLabContract = oc
  .errors({ ...commonErrors, ...authErrors, ...roleErrors, ...notFoundErrors })
  .input(removeDepartmentLabInputSchema)
  .output(z.void());

export const departmentContract = {
  get: getDepartmentContract,
  list: listDepartmentsContract,
  editField: editDepartmentFieldContract,
  addLab: addDepartmentLabContract,
  removeLab: removeDepartmentLabContract,
};
