import type { LocalizedText } from "#/lib/localized-text";
import type { PageOverrides } from "#/lib/pages";
import type { PageMetaText } from "#/orpc/page-meta/constants";
import type { PageMetaOverride, SetPageMetaInput } from "#/orpc/page-meta/contract";

/*===== The Form's Values =====*/
// What the admin has typed, in both languages at once: every box is a string, and an empty one is the default.

export type TypedText = { fa: string; en: string };

/** The texts, by the name `PAGE_META_LIMITS` gives each. */
export type FormTexts = Record<PageMetaText, TypedText>;

/** The chosen image as the form shows it: one already stored, or one just uploaded. */
export type FormImage = { mediaId: string; url: string; width: number; height: number } | null;

export type FormValues = { texts: FormTexts; image: FormImage };

export const EMPTY_TEXT: TypedText = { fa: "", en: "" };

function typed(text: LocalizedText | null | undefined): TypedText {
  return { fa: text?.fa ?? "", en: text?.en ?? "" };
}

/** The form for what's stored now; nothing stored is every box empty. */
export function fromStored(own: PageMetaOverride | undefined): FormValues {
  return {
    texts: {
      name: typed(own?.name),
      searchTitle: typed(own?.searchTitle),
      description: typed(own?.description),
      imageAlt: typed(own?.image?.alt),
    },
    image: own?.image
      ? { mediaId: own.image.mediaId, url: own.image.url, width: own.image.width, height: own.image.height }
      : null,
  };
}

/*===== Saving =====*/

function sent({ fa, en }: TypedText): { fa: string; en?: string } | null {
  return fa || en ? { fa, en } : null;
}

/** Everything the form holds, for `pageMeta.set`, which replaces what was stored and cleans and checks it. */
export function toInput({ page, values }: { page: string; values: FormValues }): SetPageMetaInput {
  const { texts, image } = values;
  return {
    page,
    name: sent(texts.name),
    searchTitle: sent(texts.searchTitle),
    description: sent(texts.description),
    image: image ? { mediaId: image.mediaId, alt: sent(texts.imageAlt) } : null,
  };
}

/*===== The Previews =====*/

/** As the site will read it once saved. A box with no Persian counts as empty, since the save refuses a lone translation. */
function stored({ fa, en }: TypedText): LocalizedText | null {
  const persian = fa.trim();
  if (!persian) return null;
  const english = en.trim();
  return english ? { fa: persian, en: english } : { fa: persian };
}

/** The form's values as the admin's choices for `page`, so the site's own resolvers show what saving would. */
export function draftOverrides({ page, values }: { page: string; values: FormValues }): PageOverrides {
  const { texts, image } = values;
  const draft: PageMetaOverride = {
    pageId: page,
    name: stored(texts.name),
    searchTitle: stored(texts.searchTitle),
    description: stored(texts.description),
    image: image && { ...image, alt: stored(texts.imageAlt) },
    updatedAt: new Date(),
  };
  return new Map([[page, draft]]);
}

/** Whether two sets of values save the same, so an unchanged form has nothing to save. */
export function sameValues(one: FormValues, other: FormValues): boolean {
  return JSON.stringify(toInput({ page: "", values: one })) === JSON.stringify(toInput({ page: "", values: other }));
}
