/*===== Stored Text =====*/

/** A text's paragraphs: stored as one text with a blank line between them, so a page can edit them as one block. */
export function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
