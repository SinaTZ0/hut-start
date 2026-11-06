import type { Database } from "#/db/client.server";
import { toIranTime } from "#/lib/iran-time";
import { localize } from "#/lib/localized-text";
import { toJalali, type JDate } from "#/lib/university/semester";
import type { ChoiceQuestion, FormQuestion } from "#/orpc/form/catalogue";
import type { FormAnswer } from "#/orpc/form/compile";
import { FORM_ANSWERS_PAGE_SIZE, FORM_TEXT_SAMPLE_SIZE } from "#/orpc/form/constants";
import type { FormAnswersPage, FormResults, QuestionResult } from "#/orpc/form/contract";
import {
  countAnswered,
  countAnswersByVersion,
  countAnswersPerDay,
  countValues,
  findForm,
  findSubmissions,
  findVersions,
  findVersionsByIds,
  latestTexts,
  numberStats,
  type FormVersionRecord,
} from "#/orpc/form/repository";
import { m } from "#/paraglide/messages";

/*===== Results =====*/
// What the admin reads of a form's answers (the plan's Results Page). Answers are counted by question id across every
// version, so rewording a question keeps its answers together, and what an earlier version asked still shows, with the
// answers it got (rule 6).

type NotFound = { kind: "not-found" };

/*===== Questions Across Versions =====*/

type ListedQuestion = { question: FormQuestion; removed: boolean };

/** A choice question's options: the newest version's in order, then those only earlier versions had. */
function mergedOptions(versions: ChoiceQuestion[]): { option: ChoiceQuestion["options"][number]; removed: boolean }[] {
  const [newest, ...older] = versions;
  if (!newest) return [];
  const seen = new Set(newest.options.map((option) => option.id));
  const merged = newest.options.map((option) => ({ option, removed: false }));
  for (const question of older) {
    for (const option of question.options) {
      if (seen.has(option.id)) continue;
      seen.add(option.id);
      merged.push({ option, removed: true });
    }
  }
  return merged;
}

/**
 * Every question the form has asked: the newest version's in its order, then those only earlier versions asked. Each is
 * taken as its newest version wrote it.
 */
function listQuestions(versions: FormVersionRecord[]): ListedQuestion[] {
  const [newest, ...older] = versions;
  if (!newest) return [];
  const seen = new Set(newest.content.questions.map((question) => question.id));
  const listed = newest.content.questions.map((question) => ({ question, removed: false }));
  for (const version of older) {
    for (const question of version.content.questions) {
      if (seen.has(question.id) || question.type === "section") continue;
      seen.add(question.id);
      listed.push({ question, removed: true });
    }
  }
  return listed;
}

/** Each choice question as every version wrote it, newest first, for its merged options. */
function choiceVersions(versions: FormVersionRecord[]): Map<string, ChoiceQuestion[]> {
  const byId = new Map<string, ChoiceQuestion[]>();
  for (const version of versions) {
    for (const question of version.content.questions) {
      if (question.type !== "choice") continue;
      byId.set(question.id, [...(byId.get(question.id) ?? []), question]);
    }
  }
  return byId;
}

/*===== Summary =====*/

/** The Jalali month of a stored `YYYY-MM-DD`, taken at noon so no zone moves it to another day. */
function jalaliOf(isoDate: string): JDate {
  return toJalali(new Date(`${isoDate}T12:00:00Z`));
}

export async function formResults({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ kind: "success"; results: FormResults } | NotFound> {
  const form = await findForm({ db, id });
  if (!form) return { kind: "not-found" };

  const versions = await findVersions({ db, formId: id });
  const listed = listQuestions(versions);
  const idsOf = (...types: FormQuestion["type"][]) =>
    listed.filter(({ question }) => types.includes(question.type)).map(({ question }) => question.id);

  /*------ Counting ------*/
  const [perVersion, perDay, answered, values, numbers, texts] = await Promise.all([
    countAnswersByVersion({ db, formId: id }),
    countAnswersPerDay({ db, formId: id }),
    countAnswered({ db, formId: id }),
    countValues({ db, formId: id, ids: idsOf("choice", "scale", "date") }),
    numberStats({ db, formId: id, ids: idsOf("number") }),
    latestTexts({ db, formId: id, ids: idsOf("text", "longText"), limit: FORM_TEXT_SAMPLE_SIZE }),
  ]);

  const valueCounts = new Map<string, Map<string, number>>();
  for (const { key, value, count } of values) {
    valueCounts.set(key, (valueCounts.get(key) ?? new Map<string, number>()).set(value, count));
  }
  const choices = choiceVersions(versions);

  /*------ Each Question ------*/
  const questions = listed.map(({ question, removed }): QuestionResult => {
    const { id: questionId, title } = question;
    if (question.type === "section") return { type: "section", id: questionId, title };

    const base = { id: questionId, title, removed, answered: answered.get(questionId) ?? 0 };
    const counts = valueCounts.get(questionId) ?? new Map<string, number>();
    switch (question.type) {
      case "choice":
        return {
          type: "choice",
          ...base,
          multiple: question.multiple,
          options: mergedOptions(choices.get(questionId) ?? [question]).map(({ option, removed: gone }) => ({
            id: option.id,
            label: option.label,
            count: counts.get(option.id) ?? 0,
            removed: gone,
          })),
        };
      case "scale": {
        const pointCounts = Array.from({ length: question.points }, (_, index) => counts.get(String(index + 1)) ?? 0);
        const total = pointCounts.reduce((sum, count) => sum + count, 0);
        const sum = pointCounts.reduce((running, count, index) => running + count * (index + 1), 0);
        return {
          type: "scale",
          ...base,
          points: question.points,
          lowLabel: question.lowLabel,
          highLabel: question.highLabel,
          counts: pointCounts,
          average: total > 0 ? sum / total : null,
        };
      }
      case "number": {
        const stats = numbers.get(questionId);
        return {
          type: "number",
          ...base,
          lowest: stats?.lowest ?? null,
          average: stats?.average ?? null,
          highest: stats?.highest ?? null,
        };
      }
      case "date": {
        const months = new Map<string, { year: number; month: number; count: number }>();
        for (const [date, count] of counts) {
          const [year, month] = jalaliOf(date);
          const key = `${year}-${String(month).padStart(2, "0")}`;
          const entry = months.get(key) ?? { year, month, count: 0 };
          months.set(key, { ...entry, count: entry.count + count });
        }
        const ordered = [...months.entries()].toSorted(([a], [b]) => a.localeCompare(b)).map(([, entry]) => entry);
        return { type: "date", ...base, months: ordered };
      }
      case "text":
      case "longText":
        return {
          type: question.type,
          ...base,
          latest: texts.filter((text) => text.key === questionId).map(({ text, createdAt }) => ({ text, createdAt })),
        };
      case "consent":
        return { type: "consent", ...base };
    }
  });

  return {
    kind: "success",
    results: {
      total: form.answerCount,
      perDay,
      versions: versions.toReversed().map((version) => ({
        number: version.number,
        publishedAt: version.publishedAt,
        answers: perVersion.get(version.id) ?? 0,
      })),
      questions,
    },
  };
}

/*===== Answers =====*/

/** One page of answers, newest first, with the versions they were given to for their columns. */
export async function formAnswers({
  db,
  id,
  page,
}: {
  db: Database;
  id: string;
  page: number;
}): Promise<{ kind: "success"; answers: FormAnswersPage } | NotFound> {
  const form = await findForm({ db, id });
  if (!form) return { kind: "not-found" };

  const rows = await findSubmissions({
    db,
    formId: id,
    limit: FORM_ANSWERS_PAGE_SIZE,
    offset: (page - 1) * FORM_ANSWERS_PAGE_SIZE,
  });
  const versions = await findVersionsByIds({ db, ids: [...new Set(rows.map((row) => row.versionId))] });

  return {
    kind: "success",
    answers: {
      total: form.answerCount,
      page,
      pageSize: FORM_ANSWERS_PAGE_SIZE,
      versions: versions
        .toSorted((a, b) => b.number - a.number)
        .map((version) => ({ id: version.id, number: version.number, questions: version.content.questions })),
      rows: rows.map((row) => ({
        id: row.id,
        trackingCode: row.trackingCode,
        createdAt: row.createdAt,
        versionId: row.versionId,
        answers: row.answers,
      })),
    },
  };
}

/*===== Export =====*/

// A cell starting with one of these is read by Excel as a formula. Answers are written by anyone with the link, so such
// a cell gets a leading apostrophe, which Excel shows as text.
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** `1405/08/15` with Latin digits, so a spreadsheet can sort it. */
function jalaliText([year, month, day]: JDate): string {
  return `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

/** A sent time as the admin reads it: the Jalali date and the time in Iran. */
function sentAtText(value: Date): string {
  const { date, hour, minute } = toIranTime(value);
  return `${jalaliText(date)} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** One answer as a cell, read beside the question its own version asked (rule 6). */
function answerText({ question, answer }: { question: FormQuestion | undefined; answer: FormAnswer | undefined }) {
  if (answer === undefined) return "";
  if (answer === true) return "✓";
  if (question?.type === "choice") {
    const labels = new Map(question.options.map((option) => [option.id, localize(option.label)]));
    const chosen = Array.isArray(answer) ? answer : [String(answer)];
    return chosen.map((optionId) => labels.get(optionId) ?? optionId).join("، ");
  }
  if (question?.type === "date" && typeof answer === "string") return jalaliText(jalaliOf(answer));
  return Array.isArray(answer) ? answer.join("، ") : String(answer);
}

/**
 * Every answer as CSV in the admin's language, newest first: tracking code, time sent, version, then one column per
 * question the form has asked. Starts with a UTF-8 mark, without which Excel shows Persian as garbage.
 */
export async function exportForm({
  db,
  id,
}: {
  db: Database;
  id: string;
}): Promise<{ kind: "success"; filename: string; csv: string } | NotFound> {
  const form = await findForm({ db, id });
  if (!form) return { kind: "not-found" };

  const versions = await findVersions({ db, formId: id });
  const submissions = await findSubmissions({ db, formId: id });
  const columns = listQuestions(versions)
    .map(({ question }) => question)
    .filter((question) => question.type !== "section");
  const byVersion = new Map(
    versions.map((version) => [
      version.id,
      { number: version.number, questions: new Map(version.content.questions.map((q) => [q.id, q])) },
    ]),
  );

  const header = [
    m.form_export_tracking_code(),
    m.form_export_sent_at(),
    m.form_export_version(),
    ...columns.map((question) => localize(question.title)),
  ];
  const lines = submissions.map((submission) => {
    const version = byVersion.get(submission.versionId);
    return [
      submission.trackingCode,
      sentAtText(submission.createdAt),
      String(version?.number ?? ""),
      ...columns.map((column) =>
        answerText({
          question: version?.questions.get(column.id) ?? column,
          answer: submission.answers[column.id],
        }),
      ),
    ];
  });

  const csv = `﻿${[header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
  return { kind: "success", filename: `${form.slug}-answers.csv`, csv };
}
