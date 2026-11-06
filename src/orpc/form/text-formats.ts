import { z } from "zod";

import {
  normalizeMobile,
  STUDENT_ID_MAX_DIGITS,
  STUDENT_ID_MIN_DIGITS,
  STUDENT_ID_PATTERN,
} from "#/lib/contact-schema";
import { toLatinDigits } from "#/lib/digits";
import { normalizePersianText } from "#/lib/persian-text";
import { m } from "#/paraglide/messages";

/*===== Text Formats =====*/
// What a text question's answer must look like, chosen by the admin from this list and never written as a pattern (the
// plan's rule 2): a preset can bring Persian digits to Latin first, check what a pattern can't (the national ID's check
// digit), and has its own message in both languages. A new need is a new preset here; an existing one never changes
// meaning (rule 7), because published forms keep using it. Browser-safe: the form page and the API both check with it.

export const TEXT_FORMATS = ["plain", "email", "mobile", "nationalId", "studentId", "digits", "link"] as const;
export type TextFormatKey = (typeof TEXT_FORMATS)[number];

export type TextFormat = {
  /**
   * Brings an answer to the one way it's stored. Must give the same result when run again on its own output: the
   * browser sends what it checked, and the server checks that again (the plan's rule 3).
   */
  normalize: (value: string) => string;
  /** Whether a normalized, non-empty answer is acceptable. */
  check: (value: string) => boolean;
  error: () => string;
  /** Whether the admin may set a minimum and maximum length. The other formats have a length of their own. */
  hasLength: boolean;
  /** For the input: the keyboard a phone shows, and whether the text always reads left to right. */
  inputMode: "text" | "email" | "tel" | "numeric" | "url";
  ltr: boolean;
};

/*------ Helpers ------*/
// Spaces, dashes and brackets people type inside numbers and codes («۰۰۱-۲۳۴۵۶۷-۹»). Not dots or slashes: dropping them
// would quietly turn «12.5» into «125» instead of refusing it.
const SEPARATORS = /[\s\-()]/g;
const NATIONAL_ID_LENGTH = 10;
const email = z.email();
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

const digitsOnly = (value: string) => toLatinDigits(value).replace(SEPARATORS, "");

/**
 * Whether `value` is an Iranian national ID (کد ملی): ten digits, not all the same, whose last digit is the check digit
 * of the other nine (each weighted 10 down to 2, the sum taken mod 11).
 */
export function isNationalId(value: string): boolean {
  if (!/^\d{10}$/.test(value) || /^(\d)\1{9}$/.test(value)) return false;
  const digits = [...value].map(Number);
  const sum = digits.slice(0, 9).reduce((total, digit, index) => total + digit * (10 - index), 0);
  const remainder = sum % 11;
  return digits[9] === (remainder < 2 ? remainder : 11 - remainder);
}

/** A web address as people type it: `hut.ac.ir` gets `https://`. */
function normalizeLink(value: string): string {
  const trimmed = value.trim();
  return trimmed && !SCHEME.test(trimmed) ? `https://${trimmed}` : trimmed;
}

/** Only http and https, to a name with a dot in it: no `javascript:`, no `localhost`. */
function isLink(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
}

/*------ The Presets ------*/

export const TEXT_FORMAT: Record<TextFormatKey, TextFormat> = {
  plain: {
    normalize: normalizePersianText,
    check: () => true,
    error: () => m.form_error_option_invalid(),
    hasLength: true,
    inputMode: "text",
    ltr: false,
  },
  email: {
    // Byte-exact apart from the ends: no Persian text normalization in an address.
    normalize: (value) => value.trim(),
    check: (value) => email.safeParse(value).success,
    error: () => m.form_error_email_invalid(),
    hasLength: false,
    inputMode: "email",
    ltr: true,
  },
  mobile: {
    normalize: normalizeMobile,
    check: (value) => /^09\d{9}$/.test(value),
    error: () => m.form_error_mobile_invalid(),
    hasLength: false,
    inputMode: "tel",
    ltr: true,
  },
  nationalId: {
    // Older IDs start with zeros that people often leave out; eight or nine digits get them back.
    normalize: (value) => {
      const digits = digitsOnly(value);
      return /^\d{8,9}$/.test(digits) ? digits.padStart(NATIONAL_ID_LENGTH, "0") : digits;
    },
    check: isNationalId,
    error: () => m.form_error_national_id_invalid(),
    hasLength: false,
    inputMode: "numeric",
    ltr: true,
  },
  studentId: {
    normalize: digitsOnly,
    check: (value) => STUDENT_ID_PATTERN.test(value),
    error: () => m.form_error_student_id_invalid({ min: STUDENT_ID_MIN_DIGITS, max: STUDENT_ID_MAX_DIGITS }),
    hasLength: false,
    inputMode: "numeric",
    ltr: true,
  },
  digits: {
    normalize: digitsOnly,
    check: (value) => /^\d+$/.test(value),
    error: () => m.form_error_digits_invalid(),
    hasLength: true,
    inputMode: "numeric",
    ltr: true,
  },
  link: {
    normalize: normalizeLink,
    check: isLink,
    error: () => m.form_error_link_invalid(),
    hasLength: false,
    inputMode: "url",
    ltr: true,
  },
};
