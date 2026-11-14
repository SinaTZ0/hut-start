import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";

import { Badge } from "#/components/primitive/badge/badge";
import { Button } from "#/components/primitive/button/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/primitive/dialog/dialog";
import { FieldError } from "#/components/primitive/field/field";
import { Spinner } from "#/components/primitive/spinner/spinner";
import { describeApiFailure } from "#/lib/api-error";
import { client, orpc } from "#/orpc/client";
import type { GeneralImage } from "#/orpc/general-image/contract";
import { MEDIA_ACCEPTED_TYPES, MEDIA_MAX_BYTES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";

/*===== General Pictures =====*/
// What an article without a cover shows, and the dialog where the admin keeps the stock (docs/frontend/article-editor.md
// → General Pictures). The pictures are everyone's: adding or deleting one here changes every article that shows it.

export const generalImagesQuery = () => orpc.generalImage.list.queryOptions();

/**
 * The picture this article shows while it has no cover: `chosen`, or the first when it picked none or its pick was
 * deleted. `onChoose(null)` follows the first.
 */
export function GeneralPicture({
  chosen,
  readOnly,
  onChoose,
}: {
  chosen: string | null;
  readOnly: boolean;
  onChoose: (id: string | null) => void;
}) {
  const { data: pictures } = useSuspenseQuery(generalImagesQuery());
  const shown = pictures.find((picture) => picture.id === chosen) ?? pictures[0];

  return (
    <div className="grid gap-2">
      <p className="text-caption text-muted-foreground">
        {shown ? m.article_editor_general_shown() : m.article_editor_general_none()}
      </p>
      {shown && <img src={shown.url} alt="" className="aspect-16/10 w-full rounded-sm bg-muted object-cover" />}
      <PicturesDialog pictures={pictures} shownId={shown?.id ?? null} readOnly={readOnly} onChoose={onChoose} />
    </div>
  );
}

/*===== The Dialog =====*/

function PicturesDialog({
  pictures,
  shownId,
  readOnly,
  onChoose,
}: {
  pictures: GeneralImage[];
  shownId: string | null;
  readOnly: boolean;
  onChoose: (id: string | null) => void;
}) {
  const queryClient = useQueryClient();
  return (
    <Dialog
      // Fresh on opening: each picture's count of articles changes with every publish, here or in another tab.
      onOpenChange={(open) => {
        if (open) void queryClient.invalidateQueries({ queryKey: orpc.generalImage.key() });
      }}
    >
      <DialogTrigger render={<Button variant="edit-outline" size="xs" disabled={readOnly} />}>
        {pictures.length > 0 ? m.article_editor_general_change() : m.article_editor_general_add()}
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{m.article_editor_general_title()}</DialogTitle>
          <DialogDescription>{m.article_editor_general_hint()}</DialogDescription>
        </DialogHeader>
        <ul className="-m-1 grid min-h-0 grid-cols-3 content-start gap-3 overflow-y-auto p-1">
          {pictures.map((picture, index) => {
            const isShown = picture.id === shownId;
            return (
              <li key={picture.id} className="relative">
                {/* The first is the default, so picking it is following the default. */}
                <button
                  type="button"
                  aria-pressed={isShown}
                  aria-label={m.article_editor_general_use()}
                  onClick={() => onChoose(index === 0 ? null : picture.id)}
                  className="block w-full cursor-pointer overflow-hidden rounded-sm outline-offset-2 hover:outline-2 hover:outline-edit-edge focus-visible:outline-2 focus-visible:outline-edit-edge aria-pressed:outline-3 aria-pressed:outline-edit"
                >
                  <img src={picture.url} alt="" className="aspect-16/10 w-full bg-muted object-cover" />
                </button>
                {index === 0 && (
                  <Badge variant="media" className="pointer-events-none absolute start-1.5 top-1.5">
                    {m.article_editor_general_default()}
                  </Badge>
                )}
                {isShown && (
                  <CheckIcon
                    aria-hidden
                    className="pointer-events-none absolute start-1.5 bottom-1.5 size-5 rounded-full bg-edit p-0.5 text-edit-foreground"
                  />
                )}
                <DeletePicture
                  picture={picture}
                  isLast={pictures.length === 1}
                  onDeleted={() => {
                    if (isShown) onChoose(null);
                  }}
                />
              </li>
            );
          })}
          <li>
            <AddPicture />
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/*===== Add =====*/

/** Uploads a photo as an article's (`media.upload`) and adds it to the list at once. */
function AddPicture() {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: async (file: File) => {
      const media = await client.media.upload({ kind: "article", file });
      await client.generalImage.add({ mediaId: media.id });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.generalImage.key() }),
    onError: (error) => {
      const failure = describeApiFailure({ error, fallback: m.article_editor_upload_failed() });
      setRefused(failure.fields.file ?? failure.message ?? m.article_editor_upload_failed());
    },
  });

  return (
    <div className="grid gap-1">
      <Button
        variant="edit-outline"
        disabled={add.isPending}
        className="aspect-16/10 h-auto w-full flex-col"
        onClick={() => input.current?.click()}
      >
        {add.isPending ? <Spinner /> : <PlusIcon aria-hidden />}
        {m.article_editor_general_add()}
        <span className="text-caption font-medium text-muted-foreground">
          {m.article_editor_cover_limit({ max: MEDIA_MAX_BYTES / 1024 / 1024 })}
        </span>
      </Button>
      <input
        ref={input}
        type="file"
        accept={MEDIA_ACCEPTED_TYPES}
        aria-label={m.article_editor_general_add()}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          // Too big is stopped here: the proxy would cut it off, with no message of ours.
          if (file.size > MEDIA_MAX_BYTES)
            return setRefused(m.media_error_too_big({ max: MEDIA_MAX_BYTES / 1024 / 1024 }));
          setRefused(null);
          add.mutate(file);
        }}
      />
      <FieldError>{refused}</FieldError>
    </div>
  );
}

/*===== Delete =====*/

/** The trash button on a picture. It asks first, saying how many articles it moves to the first picture left. */
function DeletePicture({
  picture,
  isLast,
  onDeleted,
}: {
  picture: GeneralImage;
  /** The only picture: its articles will have none. */
  isLast: boolean;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation(
    orpc.generalImage.remove.mutationOptions({
      onSuccess: async () => {
        setOpen(false);
        onDeleted();
        await queryClient.invalidateQueries({ queryKey: orpc.generalImage.key() });
      },
    }),
  );
  const failure = remove.error && describeApiFailure({ error: remove.error, fallback: m.edit_failed() }).message;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="destructive"
            size="icon-xs"
            aria-label={m.article_editor_general_delete()}
            title={m.article_editor_general_delete()}
            className="absolute end-1.5 top-1.5"
          />
        }
      >
        <Trash2Icon aria-hidden />
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{m.article_editor_general_delete_question()}</DialogTitle>
          <DialogDescription>
            {picture.usedBy === 0
              ? m.article_editor_general_delete_unused()
              : isLast
                ? m.article_editor_general_delete_last({ count: picture.usedBy })
                : m.article_editor_general_delete_used({ count: picture.usedBy })}
          </DialogDescription>
        </DialogHeader>
        <FieldError>{failure}</FieldError>
        <DialogFooter>
          <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate({ id: picture.id })}>
            {remove.isPending && <Spinner data-icon="inline-start" />}
            {m.article_editor_general_delete()}
          </Button>
          <DialogClose render={<Button variant="edit-quiet" />}>{m.article_action_cancel()}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
