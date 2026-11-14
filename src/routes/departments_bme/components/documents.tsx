import { ChevronDownIcon, DownloadIcon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#/components/primitive/collapsible/collapsible";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "#/components/primitive/item/item";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable } from "#/components/shared/editable/editable";
import { AddFile, EditableFileItem, RemoveFile } from "#/components/shared/editable/editable-file";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { orpc } from "#/orpc/client";
import { type Degree, DOCUMENT_FORMATS } from "#/orpc/department/constants";
import type { ContentAddress } from "#/lib/content/path";
import { m } from "#/paraglide/messages";
import { at, type CurriculumRow as Row, type DepartmentContent, PAGE_ID, type Track } from "../content";

type TrackPath = `fields.items[id=${string}].tracks[id=${string}]`;

/** A row's place in the document: a curriculum row of its own, or a field's track. */
type RowPath = `documents.items[id=${string}]` | TrackPath;

type CurriculumFile = Row["files"][number];

/*===== Documents =====*/

/**
 * The curriculum per degree, older editions folded away. Every row is the same: a title, a note and any number of files,
 * whether it's a specialisation or a row of its own. A row with no files shows only while editing, so it can get them.
 */
export function Documents({ content }: { content: DepartmentContent }) {
  const editing = useEditing();
  const documents = content.documents.items;
  const tracks = content.fields.items.flatMap((field) =>
    field.tracks.map((track) => ({ track, path: `fields.items[id=${field.id}].tracks[id=${track.id}]` as const })),
  );
  const hasContent = [...documents, ...tracks.map(({ track }) => track)].some((row) => row.files.length > 0);
  if (!hasContent && !editing) return null;

  return (
    <section
      id="department-documents"
      aria-labelledby="department-documents-title"
      className="mx-auto max-w-site scroll-mt-6 px-gutter py-section"
    >
      <RuledHeading
        id="department-documents-title"
        number={5}
        title={<Editable target={at("documents.title")} value={content.documents.title} />}
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        {(["bsc", "msc"] as const).map((degree) => (
          <DegreeFiles
            key={degree}
            degree={degree}
            documents={documents.filter((document) => document.degree === degree)}
            tracks={tracks.filter(({ track }) => track.degree === degree)}
          />
        ))}
      </div>
    </section>
  );
}

/*===== Degree Files =====*/

const DEGREE_TITLES = { bsc: m.department_degree_bsc, msc: m.department_degree_msc };

/** One degree's column; nothing when no row has a file. */
function DegreeFiles({
  degree,
  documents,
  tracks,
}: {
  degree: Degree;
  documents: Row[];
  tracks: { track: Track; path: TrackPath }[];
}) {
  const editing = useEditing();
  const shows = (row: { files: unknown[] }) => row.files.length > 0 || editing;
  const current = documents.filter((document) => !document.archived && shows(document));
  const archived = documents.filter((document) => document.archived && shows(document));
  const shownTracks = tracks.filter(({ track }) => shows(track));
  if (current.length === 0 && archived.length === 0 && shownTracks.length === 0 && !editing) return null;

  return (
    <div>
      <h3 className="text-h4">{DEGREE_TITLES[degree]()}</h3>
      <ItemGroup variant="ruled" className="mt-4">
        {current.map((document) => (
          <DocumentRow key={document.id} document={document} />
        ))}
        {shownTracks.map(({ track, path }) => (
          <TrackRow key={track.id} track={track} path={path} />
        ))}
      </ItemGroup>
      <div className="mt-3 empty:hidden">
        <AddFile
          formats={DOCUMENT_FORMATS}
          label={m.edit_row_add()}
          titleLabel={m.edit_row_title()}
          add={({ title, file }) =>
            orpc.page.add.call({ page: PAGE_ID, path: "documents.items", values: { degree, title }, file })
          }
        />
      </div>

      {archived.length > 0 && (
        <Collapsible className="mt-3">
          <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
            {m.department_documents_archived({ count: archived.length })}
            <ChevronDownIcon
              data-icon="inline-end"
              className="transition-transform duration-200 group-data-panel-open/button:rotate-180 motion-reduce:transition-none"
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ItemGroup variant="ruled" className="mt-3">
              {archived.map((document) => (
                <DocumentRow key={document.id} document={document} />
              ))}
            </ItemGroup>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

/*===== Rows =====*/

function DocumentRow({ document }: { document: Row }) {
  return (
    <CurriculumRow
      path={`documents.items[id=${document.id}]`}
      titleAt={at(`documents.items[id=${document.id}].title`)}
      title={document.title}
      note={document.note}
      files={document.files}
      removeDetails={m.department_row_remove_details()}
    />
  );
}

/** A track's row. Taking it off here takes it off its field's card too: it's one track. */
function TrackRow({ track, path }: { track: Track; path: TrackPath }) {
  return (
    <CurriculumRow
      path={path}
      titleAt={at(`${path}.name`)}
      title={track.name}
      note={track.note}
      files={track.files}
      removeDetails={m.department_track_remove_details()}
    />
  );
}

/*===== Curriculum Row =====*/

function CurriculumRow({
  path,
  titleAt,
  title,
  note,
  files,
  removeDetails,
}: {
  path: RowPath;
  /** Where the row's title is: a track's is its name. */
  titleAt: ContentAddress;
  title: string;
  note: string | null;
  files: CurriculumFile[];
  removeDetails: string;
}) {
  const editing = useEditing();
  const filesAt = at(`${path}.files`);

  return (
    <li>
      <Item className="flex-wrap">
        {/* Its own width to start from: with none, the title would be squeezed behind the files instead of them wrapping. */}
        <ItemContent className="basis-48">
          <ItemTitle>
            <Editable target={titleAt} value={title} />
          </ItemTitle>
          {(note || editing) && (
            <ItemDescription>
              <Editable target={at(`${path}.note`)} value={note} />
            </ItemDescription>
          )}
        </ItemContent>
        <ItemActions className="max-w-full flex-wrap">
          {editing ? (
            <>
              {files.map((file, index) => (
                <EditableFileItem
                  key={file.url}
                  target={filesAt}
                  index={index}
                  title={file.title}
                  format={file.format}
                />
              ))}
              <AddFile
                iconOnly
                formats={DOCUMENT_FORMATS}
                label={m.edit_file_add()}
                titleLabel={m.edit_file_title()}
                add={({ title: fileTitle, file }) =>
                  orpc.page.file.call({ page: PAGE_ID, path: `${path}.files[${files.length}]`, title: fileTitle, file })
                }
              />
              <RemoveFile
                name={title}
                details={removeDetails}
                remove={() => orpc.page.remove.call({ page: PAGE_ID, path })}
              />
            </>
          ) : (
            files.map((file) => (
              <SiteLink
                key={file.url}
                href={file.url}
                aria-label={m.department_file_label({ row: title, file: file.title })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <DownloadIcon data-icon="inline-start" />
                {file.title}
                <span dir="ltr" className="text-xs text-muted-foreground">
                  {file.format.toUpperCase()}
                </span>
              </SiteLink>
            ))
          )}
        </ItemActions>
      </Item>
    </li>
  );
}
