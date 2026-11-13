import { toLatinDigits } from "#/lib/digits";
import { RANK_LABELS } from "#/lib/university/people";
import { ACADEMIC_RANKS } from "#/orpc/department/constants";
import { HONORIFIC_OPTIONS, NAME_MAX_LENGTH } from "#/lib/content/field";
import {
  choiceField,
  emailField,
  linkField,
  phoneField,
  photoField,
  textField,
  textListField,
  textListPartField,
  valueField,
} from "#/orpc/edit/field";
import { m } from "#/paraglide/messages";

/*===== Office Edit Fields =====*/
// What an admin can change on an office's page. Anything left out stays locked. The office's name and lede are left out
// on purpose: they're the page's title and search description, which aren't left to in-place edits.

const TERM_FORMAT = /^\d{4}-\d{4}$/;

export const OFFICE_EDIT_FIELDS = {
  "office.intro": textField({
    row: "office",
    column: "intro",
    label: m.department_edit_label_intro,
    max: 8000,
    multiline: true,
  }),
  "office.duties": textListField({
    row: "office",
    column: "duties",
    label: m.office_edit_label_duty,
    addLabel: m.office_edit_add_duty,
    max: 1000,
  }),
  "office.notes": textListField({
    row: "office",
    column: "notes",
    label: m.office_edit_label_note,
    addLabel: m.office_edit_add_note,
    max: 1000,
  }),
  "office.faq.question": textListPartField({
    row: "office",
    column: "faq",
    part: "question",
    label: m.office_edit_label_question,
    max: 500,
  }),
  "office.faq.answer": textListPartField({
    row: "office",
    column: "faq",
    part: "answer",
    label: m.office_edit_label_answer,
    max: 4000,
  }),
  "office.place": textField({ row: "office", column: "place", label: m.office_place, max: 300 }),
  "office.hours": textField({ row: "office", column: "hours", label: m.office_hours, max: 300 }),
  "office.phone": phoneField({ row: "office", column: "phone", label: m.department_phone }),
  "office.fax": phoneField({ row: "office", column: "fax", label: m.office_fax }),
  "office.email": emailField({ row: "office", column: "email", label: m.office_email_label }),
  "officeMember.name": textField({
    row: "officeMember",
    column: "name",
    label: m.department_edit_label_member_name,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "officeMember.jobTitle": textField({
    row: "officeMember",
    column: "jobTitle",
    label: m.office_edit_label_job_title,
    max: NAME_MAX_LENGTH,
  }),
  "officeMember.degree": textField({
    row: "officeMember",
    column: "degree",
    label: m.office_edit_label_degree,
    max: NAME_MAX_LENGTH,
  }),
  "officeMember.rank": choiceField({
    row: "officeMember",
    column: "rank",
    label: m.department_edit_label_rank,
    options: ACADEMIC_RANKS.map((value) => ({ value, label: RANK_LABELS[value] })),
  }),
  "officeMember.honorific": choiceField({
    row: "officeMember",
    column: "honorific",
    label: m.edit_label_honorific,
    options: HONORIFIC_OPTIONS,
    noneLabel: m.edit_honorific_none,
  }),
  "officeMember.resumeUrl": linkField({
    row: "officeMember",
    column: "resumeUrl",
    label: m.office_edit_label_resume,
  }),
  "officeMember.photo": photoField({ row: "officeMember", column: "photoMediaId", label: m.edit_label_photo }),
  "officeMember.phone": phoneField({ row: "officeMember", column: "phone", label: m.department_phone }),
  "officeMember.email": emailField({ row: "officeMember", column: "email", label: m.department_email }),
  // Stored «1398-1400»; the page shows «۱۳۹۸–۱۴۰۰», so what's typed comes back to the stored form. It can't be emptied:
  // the term is what places a former head on the page.
  "officeMember.term": valueField({
    row: "officeMember",
    column: "term",
    label: m.office_edit_label_term,
    parse: (typed) => {
      const term = toLatinDigits(typed.trim()).replace("–", "-");
      return TERM_FORMAT.test(term) ? { kind: "ok", value: term } : { kind: "invalid", message: m.office_edit_term() };
    },
  }),
  "officeLink.title": textField({
    row: "officeLink",
    column: "title",
    label: m.office_edit_label_link_title,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "officeLink.url": linkField({ row: "officeLink", column: "url", label: m.edit_label_link, required: true }),
  // Required: having one is what puts a link among the office's systems, so emptying it would move it off the desk.
  "officeLink.description": textField({
    row: "officeLink",
    column: "description",
    label: m.office_edit_label_link_description,
    max: 500,
    required: true,
  }),
  "officeList.title": textField({
    row: "officeList",
    column: "title",
    label: m.office_edit_label_list_title,
    max: NAME_MAX_LENGTH,
    required: true,
  }),
  "officeListItem.title": textField({
    row: "officeListItem",
    column: "title",
    label: m.office_edit_label_item_title,
    max: 300,
    required: true,
  }),
  // Required: a row with a link stands in a different list from one without, so emptying it would move the row.
  "officeListItem.url": linkField({ row: "officeListItem", column: "url", label: m.edit_label_link, required: true }),
  "officeListItem.image": photoField({
    row: "officeListItem",
    column: "imageMediaId",
    label: m.office_edit_label_cover,
  }),
  "officeListItem.text": textField({
    row: "officeListItem",
    column: "text",
    label: m.office_edit_label_item_text,
    max: 1000,
  }),
};
