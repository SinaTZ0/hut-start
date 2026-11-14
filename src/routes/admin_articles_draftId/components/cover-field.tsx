import { RefreshCwIcon, Trash2Icon, UploadIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { Field, FieldLabel } from "#/components/primitive/field/field";
import type { ArticleContent } from "#/orpc/article-draft/content";
import { MEDIA_ACCEPTED_TYPES, MEDIA_MAX_BYTES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";
import { pickFiles, useArticleFiles } from "../article-uploads";
import { GeneralPicture } from "./general-pictures";

/*===== Cover Field =====*/

/**
 * The article's main photo, which its cards and header show. It's never cropped here, so the admin sees all of it.
 * Without one, the article shows a general picture, picked here or the first.
 */
export function CoverField({
  cover,
  generalImage,
  onChange,
}: {
  cover: ArticleContent["cover"];
  generalImage: ArticleContent["generalImage"];
  onChange: (patch: Pick<Partial<ArticleContent>, "cover" | "generalImage">) => void;
}) {
  const { fileUrl, uploads, readOnly } = useArticleFiles();

  const choose = async () => {
    const [file] = await pickFiles({ accept: MEDIA_ACCEPTED_TYPES });
    const photo = file && (await uploads.photo(file));
    if (photo) onChange({ cover: photo });
  };

  return (
    <Field id="article-cover">
      <FieldLabel>{m.article_editor_cover()}</FieldLabel>
      {cover ? (
        <div className="grid gap-2">
          <img
            src={fileUrl(cover.src)}
            alt=""
            width={cover.width ?? undefined}
            height={cover.height ?? undefined}
            className="block h-auto w-full rounded-sm bg-muted"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="edit-outline" size="xs" disabled={readOnly} onClick={() => void choose()}>
              <RefreshCwIcon data-icon="inline-start" />
              {m.article_editor_replace()}
            </Button>
            <Button variant="secondary" size="xs" disabled={readOnly} onClick={() => onChange({ cover: null })}>
              <Trash2Icon data-icon="inline-start" />
              {m.article_editor_remove()}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <Button
            variant="edit-outline"
            disabled={readOnly}
            className="h-24 w-full flex-col"
            onClick={() => void choose()}
          >
            <UploadIcon aria-hidden />
            {m.article_editor_cover_add()}
            <span className="text-caption font-medium text-muted-foreground">
              {m.article_editor_cover_limit({ max: MEDIA_MAX_BYTES / 1024 / 1024 })}
            </span>
          </Button>
          <GeneralPicture chosen={generalImage} readOnly={readOnly} onChoose={(id) => onChange({ generalImage: id })} />
        </div>
      )}
    </Field>
  );
}
