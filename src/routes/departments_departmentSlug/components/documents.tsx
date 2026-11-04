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
import type { CurriculumFile, Department, DepartmentDocument, DepartmentTrack } from "#/orpc/department/contract";
import { m } from "#/paraglide/messages";

/*===== Documents =====*/

/**
 * The curriculum per degree, older editions folded away. Every row is the same: a title, a note and any number of files,
 * whether it's a specialisation or a row of its own. A row with no files shows only while editing, so it can get them.
 */
export function Documents({ department }: { department: Department }) {
  const editing = useEditing();
  const tracks = department.fields.flatMap((field) => field.tracks);
  const hasContent = [...department.documents, ...tracks].some((row) => row.files.length > 0);
  if (!hasContent && !editing) return null;

  return (
    <section
      id="department-documents"
      aria-labelledby="department-documents-title"
      className="mx-auto max-w-site scroll-mt-6 px-gutter py-section"
    >
      <RuledHeading id="department-documents-title" number={5} title={m.department_documents_title()} />

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        {(["bsc", "msc"] as const).map((degree) => (
          <DegreeFiles
            key={degree}
            departmentId={department.id}
            degree={degree}
            documents={department.documents.filter((document) => document.degree === degree)}
            tracks={tracks.filter((track) => track.degree === degree)}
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
  departmentId,
  degree,
  documents,
  tracks,
}: {
  departmentId: string;
  degree: Degree;
  documents: DepartmentDocument[];
  tracks: DepartmentTrack[];
}) {
  const editing = useEditing();
  const shows = (row: { files: unknown[] }) => row.files.length > 0 || editing;
  const current = documents.filter((document) => !document.archived && shows(document));
  const archived = documents.filter((document) => document.archived && shows(document));
  const shownTracks = tracks.filter(shows);
  if (current.length === 0 && archived.length === 0 && shownTracks.length === 0 && !editing) return null;

  return (
    <div>
      <h3 className="text-h4">{DEGREE_TITLES[degree]()}</h3>
      <ItemGroup variant="ruled" className="mt-4">
        {current.map((document) => (
          <DocumentRow key={document.id} document={document} />
        ))}
        {shownTracks.map((track) => (
          <TrackRow key={track.id} track={track} />
        ))}
      </ItemGroup>
      <div className="mt-3 empty:hidden">
        <AddFile
          formats={DOCUMENT_FORMATS}
          label={m.edit_row_add()}
          titleLabel={m.edit_row_title()}
          add={({ title, file }) => orpc.department.addDocument.call({ departmentId, degree, title, file })}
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

function DocumentRow({ document }: { document: DepartmentDocument }) {
  return (
    <CurriculumRow
      targets={DOCUMENT_TARGETS}
      id={document.id}
      title={document.title}
      note={document.note}
      files={document.files}
      removeDetails={m.department_row_remove_details()}
      remove={() => orpc.department.removeDocument.call({ id: document.id })}
    />
  );
}

function TrackRow({ track }: { track: DepartmentTrack }) {
  return (
    <CurriculumRow
      targets={TRACK_TARGETS}
      id={track.id}
      title={track.name}
      note={track.note}
      files={track.files}
      removeDetails={m.department_track_remove_details()}
      remove={() => orpc.department.removeTrack.call({ id: track.id })}
    />
  );
}

const DOCUMENT_TARGETS = {
  title: "document.title",
  note: "document.note",
  files: "document.files",
  fileTitle: "document.fileTitle",
} as const;

const TRACK_TARGETS = {
  title: "track.name",
  note: "track.note",
  files: "track.files",
  fileTitle: "track.fileTitle",
} as const;

/*===== Curriculum Row =====*/

function CurriculumRow({
  targets,
  id,
  title,
  note,
  files,
  removeDetails,
  remove,
}: {
  targets: typeof DOCUMENT_TARGETS | typeof TRACK_TARGETS;
  id: string;
  title: string;
  note: string | null;
  files: CurriculumFile[];
  removeDetails: string;
  remove: () => Promise<unknown>;
}) {
  const editing = useEditing();

  return (
    <li>
      <Item className="flex-wrap">
        {/* Its own width to start from: with none, the title would be squeezed behind the files instead of them wrapping. */}
        <ItemContent className="basis-48">
          <ItemTitle>
            <Editable target={targets.title} id={id} value={title} />
          </ItemTitle>
          {(note || editing) && (
            <ItemDescription>
              <Editable target={targets.note} id={id} value={note} />
            </ItemDescription>
          )}
        </ItemContent>
        <ItemActions className="max-w-full flex-wrap">
          {editing ? (
            <>
              {files.map((file, index) => (
                <EditableFileItem
                  key={file.url}
                  target={targets.files}
                  titleTarget={targets.fileTitle}
                  id={id}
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
                  orpc.edit.file.call({ target: targets.files, id, index: files.length, title: fileTitle, file })
                }
              />
              <RemoveFile name={title} details={removeDetails} remove={remove} />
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
