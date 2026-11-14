import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { toast } from "#/components/primitive/toast/toast";
import { FormAlert } from "#/components/shared/form-alert/form-alert";
import { describeApiFailure } from "#/lib/api-error";
import { type Page, type PageId, pageName, resolvePageText } from "#/lib/pages";
import { orpc } from "#/orpc/client";
import type { PageMetaText } from "#/orpc/page-meta/constants";
import type { PageMetaOverride } from "#/orpc/page-meta/contract";
import { m } from "#/paraglide/messages";
import type { Locale } from "#/paraglide/runtime";
import { draftOverrides, EMPTY_TEXT, type FormValues, fromStored, sameValues, toInput } from "../form-values";
import { ImageField } from "./image-field";
import { Previews } from "./previews";
import { TextField } from "./text-field";

/*===== Page Meta Form =====*/

/**
 * One page's name, search title, description and preview image, beside the previews they give. Saving replaces all of
 * the page's choices at once; the parent remounts the form with what was stored.
 */
export function PageMetaForm({ entry, own }: { entry: Page; own: PageMetaOverride | undefined }) {
  const queryClient = useQueryClient();
  const [saved] = useState(() => fromStored(own));
  const [values, setValues] = useState(saved);
  const page = entry.id;
  const overrides = draftOverrides({ page, values });
  const home = entry.group === "home";

  const save = useMutation(
    orpc.pageMeta.set.mutationOptions({
      onSuccess: async () => {
        toast.add({ title: m.page_meta_saved(), type: "success" });
        // The menus, breadcrumbs and heads read this list; the site's pages load it again when next opened.
        await queryClient.invalidateQueries({ queryKey: orpc.pageMeta.list.key() });
      },
    }),
  );
  const failure = save.error ? describeApiFailure({ error: save.error, fallback: m.page_meta_save_failed() }) : null;
  const changed = !sameValues(values, saved);

  /*------ What Each Box Shows When Empty ------*/
  // Read by the site's own resolvers with that box emptied: the Persian box cleared takes the whole value back to the
  // default; the English one cleared leaves its Persian, which an English page falls back to.
  const shownWithout = (field: PageMetaText, locale: Locale): string | undefined => {
    const text = values.texts[field];
    const without = draftOverrides({
      page,
      values: { ...values, texts: { ...values.texts, [field]: locale === "fa" ? EMPTY_TEXT : { ...text, en: "" } } },
    });
    if (field === "name") return pageName({ entry, overrides: without, locale });
    const resolved = resolvePageText({ id: page as PageId, overrides: without, locale });
    if (field === "searchTitle") return resolved.title;
    if (field === "description") return resolved.description;
    return resolved.image?.alt;
  };
  const placeholders = (field: PageMetaText) => ({ fa: shownWithout(field, "fa"), en: shownWithout(field, "en") });

  const setText = (field: PageMetaText) => (text: FormValues["texts"][PageMetaText]) =>
    setValues((current) => ({ ...current, texts: { ...current.texts, [field]: text } }));

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(toInput({ page, values }));
      }}
      className="flex items-start gap-10"
    >
      {/*===== Values =====*/}
      <div className="grid min-w-0 flex-1 gap-8">
        <FormAlert message={failure?.message ?? undefined} />

        {home ? (
          <p className="text-body-sm text-muted-foreground">{m.page_meta_home_title()}</p>
        ) : (
          <>
            <TextField
              limit="name"
              label={m.page_meta_field_name()}
              hint={m.page_meta_field_name_hint()}
              value={values.texts.name}
              placeholders={placeholders("name")}
              error={failure?.fields.name}
              onChange={setText("name")}
            />
            <TextField
              limit="searchTitle"
              label={m.page_meta_field_search_title()}
              hint={m.page_meta_field_search_title_hint()}
              value={values.texts.searchTitle}
              placeholders={placeholders("searchTitle")}
              error={failure?.fields.searchTitle}
              onChange={setText("searchTitle")}
            />
          </>
        )}
        <TextField
          limit="description"
          label={m.page_meta_field_description()}
          hint={m.page_meta_field_description_hint()}
          value={values.texts.description}
          placeholders={placeholders("description")}
          multiline
          error={failure?.fields.description}
          onChange={setText("description")}
        />
        <ImageField
          image={values.image}
          error={failure?.fields.image}
          onChange={(image) => setValues((current) => ({ ...current, image }))}
        />
        {values.image && (
          <TextField
            limit="imageAlt"
            label={m.page_meta_field_image_alt()}
            hint={m.page_meta_field_image_alt_hint()}
            value={values.texts.imageAlt}
            placeholders={placeholders("imageAlt")}
            error={failure?.fields["image.alt"]}
            onChange={setText("imageAlt")}
          />
        )}

        <div className="flex items-center gap-4">
          <Button type="submit" variant="edit" disabled={!changed || save.isPending}>
            {save.isPending && <Spinner data-icon="inline-start" />}
            {m.page_meta_save()}
          </Button>
          {changed && <span className="text-body-sm text-muted-foreground">{m.page_meta_unsaved()}</span>}
        </div>
      </div>

      {/*===== Previews =====*/}
      <div className="sticky top-8 w-104 shrink-0">
        <Previews entry={entry} overrides={overrides} />
      </div>
    </form>
  );
}
