/*===== Academic Values =====*/
// The fixed choices of the department and office pages' documents (`src/content/`): stored as plain text, so adding a
// value is a code change. The pages show them through their own labels (`src/lib/university/people.ts` for ranks and
// honorifics).

/** Faculty teach and hold an academic rank; staff run the office and the labs. */
export const MEMBER_KINDS = ["faculty", "staff"] as const;

/** Academic ranks, highest first: the department page lists faculty in this order. */
export const ACADEMIC_RANKS = ["professor", "associate", "assistant", "lecturer"] as const;

export type AcademicRank = (typeof ACADEMIC_RANKS)[number];

/** The title before a name: «دکتر» for a doctorate, «مهندس» for an engineering degree. */
export const HONORIFICS = ["doctor", "engineer"] as const;

export type Honorific = (typeof HONORIFICS)[number];

export const DEGREES = ["bsc", "msc"] as const;

export type Degree = (typeof DEGREES)[number];

/** A curriculum file's format. */
export const DOCUMENT_FORMATS = ["pdf", "doc", "docx"] as const;

/** On the labs page: a faculty member in charge of a lab, or staff who run them. */
export const LAB_ROLES = ["supervisor", "expert"] as const;

/** A lab file's format; manuals sometimes come as an archive. */
export const LAB_FILE_FORMATS = ["pdf", "doc", "docx", "zip", "rar"] as const;
