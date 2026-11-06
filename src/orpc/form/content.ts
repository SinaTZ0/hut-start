import { z } from "zod";

import { formQuestionsSchema, localizedText, publishedQuestionsSchema } from "#/orpc/form/catalogue";
import { m } from "#/paraglide/messages";

/*===== Form Content =====*/
// Everything a visitor sees of a form: its title, its intro and its questions. The working copy (`form.content`) is one,
// saved as the admin types, and each published version (`form_version.content`) keeps its own copy, so a visitor only
// ever sees published text and an answer is always read beside what it answered (the plan's rule 6). Browser-safe.

export const FORM_TITLE_MAX_LENGTH = 200;
export const FORM_INTRO_MAX_LENGTH = 2000;

/** The working copy: the right shape, whether or not it's ready to publish. */
export const formContentSchema = z.object({
  title: localizedText(FORM_TITLE_MAX_LENGTH),
  /** A paragraph above the questions, or nothing when its Persian is empty. */
  intro: localizedText(FORM_INTRO_MAX_LENGTH),
  questions: formQuestionsSchema,
});

export type FormContent = z.infer<typeof formContentSchema>;

/** What publishing asks for: a title, and questions that make a form (`publishedQuestionsSchema`). */
export const publishedContentSchema = formContentSchema.extend({
  title: formContentSchema.shape.title.refine((title) => title.fa !== "", {
    error: () => m.form_builder_error_text_required(),
    path: ["fa"],
  }),
  questions: publishedQuestionsSchema,
});

/** What a new form starts as. */
export const EMPTY_FORM_CONTENT: FormContent = {
  title: { fa: "" },
  intro: { fa: "" },
  questions: [],
};
