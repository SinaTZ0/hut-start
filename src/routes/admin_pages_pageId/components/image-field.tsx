import { useMutation } from "@tanstack/react-query";
import { RotateCcwIcon, UploadIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "#/components/primitive/button/button";
import { FieldDescription, FieldError, FieldLegend, FieldSet } from "#/components/primitive/field/field";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { describeApiFailure } from "#/lib/api-error";
import { siteImage } from "#/lib/site";
import { orpc } from "#/orpc/client";
import { MEDIA_ACCEPTED_TYPES, MEDIA_MAX_BYTES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";
import type { FormImage } from "../form-values";

/*===== Image Field =====*/

/**
 * The page's link-preview image. It uploads as soon as it's picked, as an article's photo (`media.upload`, kind
 * `article`), and is claimed when the form is saved; one picked and never saved is cleared away with the other
 * unclaimed uploads (docs/backend/media.md).
 */
export function ImageField({
  image,
  error,
  onChange,
}: {
  image: FormImage;
  /** The server's word on it. */
  error?: string;
  onChange: (image: FormImage) => void;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  // Too big is stopped here: the proxy would cut it off, with no message of ours.
  const [tooBig, setTooBig] = useState(false);
  const upload = useMutation(
    orpc.media.upload.mutationOptions({
      onSuccess: (media) =>
        onChange({ mediaId: media.id, url: media.urls.full ?? "", width: media.width, height: media.height }),
    }),
  );
  const failure = upload.error
    ? describeApiFailure({ error: upload.error, fallback: m.page_meta_image_failed() })
    : null;
  const shown =
    error ??
    (tooBig ? m.media_error_too_big({ max: MEDIA_MAX_BYTES / 1024 / 1024 }) : undefined) ??
    failure?.fields.file ??
    failure?.message ??
    undefined;
  const fallback = siteImage();

  return (
    <FieldSet data-invalid={shown ? true : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <FieldLegend>{m.page_meta_field_image()}</FieldLegend>
          <FieldDescription>{m.page_meta_field_image_hint()}</FieldDescription>
        </div>
        {image && (
          <Button variant="ghost" size="xs" className="shrink-0" onClick={() => onChange(null)}>
            <RotateCcwIcon data-icon="inline-start" />
            {m.page_meta_reset()}
          </Button>
        )}
      </div>

      <div className="flex items-end gap-4">
        {/* Cropped as Telegram and WhatsApp crop it, to the 1200 × 630 the default image is made at. */}
        <figure className="grid w-72 gap-1">
          <img
            src={image?.url ?? fallback?.url}
            alt=""
            className="aspect-1200/630 w-full rounded-sm border bg-muted object-cover"
          />
          {!image && (
            <figcaption className="text-caption text-muted-foreground">{m.page_meta_image_default()}</figcaption>
          )}
        </figure>
        <div className="grid gap-1">
          <Button variant="edit-outline" size="sm" disabled={upload.isPending} onClick={() => input.current?.click()}>
            {upload.isPending ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
            {image ? m.page_meta_image_replace() : m.page_meta_image_upload()}
          </Button>
          <span className="text-caption text-muted-foreground">
            {m.article_editor_cover_limit({ max: MEDIA_MAX_BYTES / 1024 / 1024 })}
          </span>
        </div>
      </div>

      <input
        ref={input}
        id={inputId}
        type="file"
        accept={MEDIA_ACCEPTED_TYPES}
        aria-label={m.page_meta_image_upload()}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setTooBig(file.size > MEDIA_MAX_BYTES);
          if (file.size <= MEDIA_MAX_BYTES) upload.mutate({ kind: "article", file });
        }}
      />
      <FieldError>{shown}</FieldError>
    </FieldSet>
  );
}
