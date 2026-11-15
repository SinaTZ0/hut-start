import type { LocalizedText } from "#/lib/localized-text";
import type { JDate } from "#/lib/university/semester";
import type { CalendarKind } from "#/orpc/calendar/constants";

/*===== Academic Calendar =====*/
// The first semester of 1405–1406 (term 4051), from the official calendar (hut.ac.ir/fa/w/-772), and the rules from
// the academic council's resolutions and the academic regulations, as the old calendar page listed them. Loaded once on
// a new server (`seed pages calendar`) as the current semester; after that the semesters are the admin's
// (`/admin/calendar`, docs/frontend/calendar.md).

export type SeedRule = "absence" | "recheck" | "project" | "prereg" | "units" | "evaluation";

export type SeedDate = {
  key: string;
  label: LocalizedText;
  kind: CalendarKind;
  entryYears?: number[];
  rule?: SeedRule;
  start: JDate;
  end?: JDate;
  milestone?: boolean;
};

const REGISTRATION: LocalizedText = { fa: "انتخاب واحد", en: "Course registration" };
const ADD_DROP: LocalizedText = { fa: "حذف و اضافه", en: "Add and drop" };
const PREREGISTRATION: LocalizedText = { fa: "پیش‌ثبت‌نام", en: "Pre-registration" };

export const calendarSemester = {
  name: { fa: "نیم‌سال اول سال تحصیلی ۱۴۰۵–۱۴۰۶", en: "First semester of 1405–1406" } satisfies LocalizedText,
  code: 4051,
  entryYears: [1402, 1403, 1404],
  sourceHref: "https://hut.ac.ir/fa/w/-772",

  /** In the calendar's order of numbering. */
  rules: [
    {
      key: "absence",
      text: {
        fa: "براساس ماده ۱۷ آیین‌نامه آموزشی، دانشجویی که در درسی غیبت بیش از حد داشته باشد، مجاز به حذف اضطراری آن درس نیست.",
        en: "Under article 17 of the academic regulations, a student with too many absences in a course may not withdraw from it.",
      },
    },
    {
      key: "recheck",
      text: {
        fa: "یک هفته پس از پایان حذف و اضافه، انتخاب واحد خود را دوباره بررسی کنید تا از تغییراتی که استاد راهنما داده باخبر شوید.",
        en: "A week after add and drop ends, check your registration again for changes your advisor made.",
      },
    },
    {
      key: "project",
      text: {
        fa: "نمره پروژه باید تا آخرین مهلت ثبت نمره پروژه ثبت و پروژه به کتابخانه تحویل شده باشد.",
        en: "Project grades must be in, and the project with the library, by the last day for project grades.",
      },
    },
    {
      key: "prereg",
      text: {
        fa: "دانشجویی که در پیش‌ثبت‌نام شرکت نکند، در نیم‌سال بعد فقط در روز انتخاب واحد با تأخیر می‌تواند انتخاب واحد کند.",
        en: "Skip pre-registration and next semester you can only register on the late registration day.",
      },
    },
    {
      key: "units",
      text: {
        fa: "دانشجویی که در انتخاب واحد شرکت نکند، در حذف و اضافه حداکثر ۱۴ واحد می‌تواند بگیرد.",
        en: "Skip registration and you can take at most 14 units in add and drop.",
      },
    },
    {
      key: "evaluation",
      text: {
        fa: "دانشجویی که در ارزشیابی اساتید شرکت نکند، کارت ورود به جلسه امتحان نمی‌گیرد و نمی‌تواند برای نیم‌سال بعد پیش‌ثبت‌نام کند.",
        en: "Skip the teaching evaluation and you get no exam entry card and can't pre-register for next semester.",
      },
    },
  ] satisfies { key: SeedRule; text: LocalizedText }[],

  /** By start. */
  dates: [
    {
      key: "reg-1402",
      label: REGISTRATION,
      kind: "registration",
      entryYears: [1402],
      rule: "units",
      start: [1405, 6, 15],
      milestone: true,
    },
    {
      key: "reg-1403",
      label: REGISTRATION,
      kind: "registration",
      entryYears: [1403],
      rule: "units",
      start: [1405, 6, 16],
    },
    {
      key: "reg-1404",
      label: REGISTRATION,
      kind: "registration",
      entryYears: [1404],
      rule: "units",
      start: [1405, 6, 17],
    },
    {
      key: "reg-late",
      label: { fa: "انتخاب واحد با تأخیر", en: "Late registration" },
      kind: "registration",
      start: [1405, 6, 18],
    },
    {
      key: "classes-start",
      label: { fa: "شروع کلاس‌ها", en: "Classes begin" },
      kind: "classes",
      start: [1405, 6, 28],
      milestone: true,
    },
    {
      key: "adddrop-1402",
      label: ADD_DROP,
      kind: "changes",
      entryYears: [1402],
      rule: "recheck",
      start: [1405, 7, 5],
      milestone: true,
    },
    {
      key: "adddrop-1403",
      label: ADD_DROP,
      kind: "changes",
      entryYears: [1403, 1404],
      rule: "recheck",
      start: [1405, 7, 6],
    },
    {
      key: "single-drop",
      label: { fa: "حذف تک‌درس", en: "Single-course withdrawal" },
      kind: "changes",
      rule: "absence",
      start: [1405, 9, 24],
      end: [1405, 9, 25],
      milestone: true,
    },
    {
      key: "evaluation",
      label: { fa: "ارزشیابی اساتید", en: "Teaching evaluation" },
      kind: "evaluation",
      rule: "evaluation",
      start: [1405, 9, 28],
      end: [1405, 10, 11],
      milestone: true,
    },
    {
      key: "prereg-1402",
      label: PREREGISTRATION,
      kind: "evaluation",
      entryYears: [1402],
      rule: "prereg",
      start: [1405, 9, 29],
    },
    {
      key: "prereg-1403",
      label: PREREGISTRATION,
      kind: "evaluation",
      entryYears: [1403, 1404],
      rule: "prereg",
      start: [1405, 9, 30],
    },
    {
      key: "classes-end",
      label: { fa: "پایان کلاس‌ها", en: "Classes end" },
      kind: "classes",
      start: [1405, 10, 15],
      milestone: true,
    },
    {
      key: "practical-exams",
      label: { fa: "امتحانات دروس عملی", en: "Practical exams" },
      kind: "exams",
      start: [1405, 10, 19],
      end: [1405, 10, 23],
    },
    {
      key: "exams",
      label: { fa: "امتحانات پایان‌ترم", en: "Final exams" },
      kind: "exams",
      start: [1405, 10, 26],
      end: [1405, 11, 13],
      milestone: true,
    },
    {
      key: "project-deadline",
      label: {
        fa: "آخرین مهلت ثبت نمره پروژه و تحویل به کتابخانه",
        en: "Last day for project grades and library submission",
      },
      kind: "exams",
      rule: "project",
      start: [1405, 11, 15],
    },
  ] satisfies SeedDate[] as SeedDate[],
};
