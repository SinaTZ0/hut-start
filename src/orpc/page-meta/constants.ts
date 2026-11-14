/*===== Page Metadata Limits =====*/
// Browser-safe, shared by the API and the admin's form. `max` is what's refused: past it a value is no longer a name or
// a title. `shown` is what search engines and menus show before cutting it off: the form warns past it, never refuses
// (docs/frontend/pages.md → What the Admin Chooses).

export const PAGE_META_LIMITS = {
  name: { shown: 40, max: 100 },
  searchTitle: { shown: 60, max: 150 },
  description: { shown: 160, max: 400 },
  imageAlt: { shown: 125, max: 200 },
} as const;

export type PageMetaText = keyof typeof PAGE_META_LIMITS;
