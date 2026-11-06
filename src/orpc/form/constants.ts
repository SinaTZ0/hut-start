/*===== Form Constants =====*/
// Browser-safe values shared by the API and the admin's builder.

/**
 * A form's address, `/form/<slug>`: lowercase Latin letters and digits in words joined by single dashes (`food-1405`).
 * Latin, so a link survives being pasted anywhere; the builder suggests one with the year in it.
 */
export const FORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FORM_SLUG_MIN_LENGTH = 3;
export const FORM_SLUG_MAX_LENGTH = 60;

/** How many answers the Answers tab shows at a time. */
export const FORM_ANSWERS_PAGE_SIZE = 50;

/** How many of a text question's latest answers the Summary tab lists; the rest are in the Answers tab. */
export const FORM_TEXT_SAMPLE_SIZE = 20;
