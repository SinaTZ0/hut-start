import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { ArrowRightIcon, ImagesIcon, PlusIcon, XIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { Input } from "#/components/primitive/input/input";
import { ArticleFileCard, FILE_CARD_CLASSES } from "#/components/shared/article/article-attachments";
import { articleFigureMat, ArticleFigureImage } from "#/components/shared/article/article-figure";
import type { ArticleAttachment, ArticleImage } from "#/orpc/home-feed/article-body";
import { MEDIA_ACCEPTED_TYPES } from "#/orpc/media/constants";
import { m } from "#/paraglide/messages";
import type { RunSpec } from "../article-extensions";
import { pickFiles, uploadAllPhotos, useArticleFiles } from "../article-uploads";

/*===== Blocks in the Article =====*/
// Drawn with the page's own parts, in place of the button or link they are there. Selecting one and what it can do is in
// `block-bar.tsx`, and these keep to what belongs to the block itself.

function runSpec(decorations: ReactNodeViewProps["decorations"]): RunSpec {
  return Object.assign({}, ...decorations.map((decoration) => decoration.spec as RunSpec)) as RunSpec;
}

/*===== Photo =====*/

export function PhotoNode({ node, decorations }: ReactNodeViewProps) {
  const { fileUrl } = useArticleFiles();
  const attrs = node.attrs as ArticleImage["attrs"];
  const image = { ...attrs, src: fileUrl(attrs.src) };
  const { paired } = runSpec(decorations);

  return (
    <NodeViewWrapper className={articleFigureMat({ image, paired })}>
      <ArticleFigureImage image={image} paired={paired} />
    </NodeViewWrapper>
  );
}

/*===== File =====*/

export function FileNode({ node, decorations }: ReactNodeViewProps) {
  const { firstFile } = runSpec(decorations);

  return (
    <NodeViewWrapper className="grid gap-2">
      {firstFile && <p className="text-caption font-bold text-muted-foreground">{m.article_attachments()}</p>}
      <div className={FILE_CARD_CLASSES}>
        <ArticleFileCard file={node.attrs as ArticleAttachment["attrs"]} />
      </div>
    </NodeViewWrapper>
  );
}

/*===== Photo Set =====*/

type GalleryPhoto = { src: string; alt: string };

/**
 * A photo set as a grid of its photos, each one to take out or move toward the start. The page's strip shows them in this
 * order. Selecting the set opens up their descriptions, which would crowd it the rest of the time.
 */
export function GalleryNode({ node, editor, getPos, selected }: ReactNodeViewProps) {
  const { fileUrl, uploads, readOnly } = useArticleFiles();
  const images = node.attrs.images as GalleryPhoto[];

  /** From the document as it is now, since an upload can finish long after this drew. */
  const change = (next: (current: GalleryPhoto[]) => GalleryPhoto[]) => {
    const pos = getPos();
    if (pos === undefined) return;
    const { state, view } = editor;
    const current = state.doc.nodeAt(pos);
    if (current?.type.name !== "gallery") return;
    const changed = next(current.attrs.images as GalleryPhoto[]);
    // A set with no photos is no set.
    view.dispatch(
      changed.length > 0
        ? state.tr.setNodeAttribute(pos, "images", changed)
        : state.tr.delete(pos, pos + current.nodeSize),
    );
  };

  const addPhotos = async () => {
    const files = await pickFiles({ accept: MEDIA_ACCEPTED_TYPES, multiple: true });
    const photos = await uploadAllPhotos({ uploads, files });
    if (photos.length > 0) change((current) => [...current, ...photos.map(({ src }) => ({ src, alt: "" }))]);
  };

  return (
    <NodeViewWrapper className="rounded-lg border bg-card p-3">
      <p className="mb-2.5 flex items-center gap-2 text-body-sm font-bold text-heading">
        <ImagesIcon aria-hidden className="size-4" />
        {m.article_photos({ count: images.length })}
      </p>
      <div className="grid grid-cols-photo-set gap-2">
        {images.map((image, index) => (
          <div key={image.src} className="grid content-start gap-1.5">
            <div className="group/photo relative overflow-hidden rounded-sm bg-muted">
              <img
                src={fileUrl(image.src)}
                alt={image.alt}

                className="block aspect-3/2 w-full object-cover"
              />
              {!readOnly && (
                <div className="absolute inset-x-1 top-1 flex justify-between opacity-0 transition-opacity group-focus-within/photo:opacity-100 group-hover/photo:opacity-100 motion-reduce:transition-none">
                  <Button
                    variant="edit"
                    size="icon-xs"
                    aria-label={m.article_editor_remove_photo()}
                    title={m.article_editor_remove_photo()}
                    onClick={() => change((current) => current.filter((photo) => photo.src !== image.src))}
                  >
                    <XIcon aria-hidden />
                  </Button>
                  {index > 0 && (
                    <Button
                      variant="edit"
                      size="icon-xs"
                      aria-label={m.article_editor_photo_earlier()}
                      title={m.article_editor_photo_earlier()}
                      onClick={() =>
                        change((current) => {
                          const at = current.findIndex((photo) => photo.src === image.src);
                          const moved = current.filter((photo) => photo.src !== image.src);
                          const photo = current[at];
                          if (photo) moved.splice(Math.max(0, at - 1), 0, photo);
                          return moved;
                        })
                      }
                    >
                      <ArrowRightIcon aria-hidden className="ltr:rotate-180" />
                    </Button>
                  )}
                </div>
              )}
            </div>
            {selected && !readOnly && (
              <Input
                aria-label={m.article_editor_photo_description()}
                placeholder={m.article_editor_photo_description_short()}
                dir="auto"
                variant="compact"
                value={image.alt}
                onChange={(event) => {
                  const alt = event.target.value;
                  change((current) => current.map((photo) => (photo.src === image.src ? { ...photo, alt } : photo)));
                }}
              />
            )}
          </div>
        ))}
        {!readOnly && (
          <Button
            variant="edit-outline"
            size="xs"
            className="aspect-3/2 h-auto w-full flex-col"
            onClick={() => void addPhotos()}
          >
            <PlusIcon aria-hidden />
            {m.article_editor_add_photos()}
          </Button>
        )}
      </div>
    </NodeViewWrapper>
  );
}
