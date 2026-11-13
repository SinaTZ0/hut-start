import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS, DOCUMENT_FORMATS, LAB_FILE_FORMATS } from "#/orpc/department/constants";
import { FILE_TITLE_MAX_LENGTH, HONORIFIC_OPTIONS, NAME_MAX_LENGTH } from "#/lib/content/field";
import {
  choiceField,
  countField,
  emailField,
  fileField,
  fileListField,
  linkField,
  phoneField,
  photoField,
  referenceField,
  textField,
  textListField,
  textListPartField,
} from "#/orpc/edit/field";
import { m } from "#/paraglide/messages";

/*===== Department Edit Fields =====*/
// What an admin can change on a department's page. Anything left out stays locked. The department's name and lede are
// left out on purpose: they're the page's title and search description, which aren't left to in-place edits. So is the
// labs page's introduction, whose first paragraph is that page's search description.

export const DEPARTMENT_EDIT_FIELDS = {
  "department.quote": textField({ row: "department", column: "quote", label: m.department_edit_label_quote, max: 500 }),
  "department.intro": textField({
    row: "department",
    column: "intro",
    label: m.department_edit_label_intro,
    max: 8000,
    required: true,
    multiline: true,
  }),
  "department.head": referenceField({
    row: "department",
    column: "headMemberId",
    label: m.department_head,
    references: "faculty",
  }),
  "department.studentCount": countField({
    row: "department",
    column: "studentCount",
    label: m.department_edit_label_student_count,
    max: 1_000_000,
    message: m.department_edit_student_count,
  }),
  "member.name": textField({
    row: "member",
    column: "name",
    label: m.department_edit_label_member_name,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "member.jobTitle": textField({
    row: "member",
    column: "jobTitle",
    label: m.department_edit_label_job_title,
    max: NAME_MAX_LENGTH,
  }),
  "member.office": textField({
    row: "member",
    column: "office",
    label: m.department_edit_label_office,
    max: NAME_MAX_LENGTH,
  }),
  "member.honorific": choiceField({
    row: "member",
    column: "honorific",
    label: m.edit_label_honorific,
    options: HONORIFIC_OPTIONS,
    noneLabel: m.edit_honorific_none,
  }),
  "member.homepageUrl": linkField({ row: "member", column: "homepageUrl", label: m.department_edit_label_homepage }),
  "member.scholarUrl": linkField({ row: "member", column: "scholarUrl", label: m.department_edit_label_scholar }),
  "member.photo": photoField({ row: "member", column: "photoMediaId", label: m.edit_label_photo }),
  "member.phone": phoneField({ row: "member", column: "phone", label: m.department_phone }),
  "member.email": emailField({ row: "member", column: "email", label: m.department_email }),
  "member.rank": choiceField({
    row: "faculty",
    column: "rank",
    label: m.department_edit_label_rank,
    options: ACADEMIC_RANKS.map((value) => ({ value, label: RANK_LABELS[value] })),
  }),
  "field.name": textField({
    row: "field",
    column: "name",
    label: m.department_edit_label_field_name,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "field.summary": textField({
    row: "field",
    column: "summary",
    label: m.department_edit_label_field_summary,
    max: 1000,
    required: true,
  }),
  "track.name": textField({
    row: "track",
    column: "name",
    label: m.department_edit_label_track_name,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "track.note": textField({
    row: "track",
    column: "note",
    label: m.department_edit_label_track_note,
    max: 200,
  }),
  "track.files": fileListField({
    row: "track",
    column: "files",
    label: m.department_edit_label_file,
    formats: DOCUMENT_FORMATS,
  }),
  "track.fileTitle": textListPartField({
    row: "track",
    column: "files",
    part: "title",
    label: m.edit_file_title,
    max: FILE_TITLE_MAX_LENGTH,
  }),
  "lab.name": textField({
    row: "lab",
    column: "name",
    label: m.department_edit_label_lab_name,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "lab.description": textField({
    row: "lab",
    column: "description",
    label: m.department_edit_label_lab_description,
    max: 1000,
  }),
  "lab.equipment": textListField({
    row: "lab",
    column: "equipment",
    label: m.department_edit_label_equipment,
    addLabel: m.department_edit_add_equipment,
    max: 300,
  }),
  "member.labNote": textField({
    row: "member",
    column: "labNote",
    label: m.department_edit_label_lab_note,
    max: 300,
  }),
  "labFile.title": textField({
    row: "labFile",
    column: "title",
    label: m.department_edit_label_document_title,
    max: 200,
    required: true,
  }),
  "document.title": textField({
    row: "document",
    column: "title",
    label: m.department_edit_label_document_title,
    max: 200,
    required: true,
  }),
  "labFile.file": fileField({
    row: "labFile",
    column: "url",
    formatColumn: "format",
    label: m.department_edit_label_file,
    formats: LAB_FILE_FORMATS,
  }),
  "document.note": textField({
    row: "document",
    column: "note",
    label: m.department_edit_label_row_note,
    max: 200,
  }),
  "document.files": fileListField({
    row: "document",
    column: "files",
    label: m.department_edit_label_file,
    formats: DOCUMENT_FORMATS,
  }),
  "document.fileTitle": textListPartField({
    row: "document",
    column: "files",
    part: "title",
    label: m.edit_file_title,
    max: FILE_TITLE_MAX_LENGTH,
  }),
};
