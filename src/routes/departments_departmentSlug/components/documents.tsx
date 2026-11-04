import { ChevronDownIcon, DownloadIcon, FileTextIcon } from "lucide-react";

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
import { FileRow } from "#/components/shared/file-row/file-row";
import { SiteLink } from "#/components/shared/site-link/site-link";
import type { Department, DepartmentDocument, DepartmentTrack } from "#/orpc/department/contract";
import { m } from "#/paraglide/messages";
import { RuledHeading } from "#/components/shared/ruled-heading/ruled-heading";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable } from "#/components/shared/editable/editable";
import { AddFile, EditableFile, RemoveFile } from "#/components/shared/editable/editable-file";
import { orpc } from "#/orpc/client";
import { type Degree, DOCUMENT_FORMATS } from "#/orpc/department/constants";

/*===== Documents =====*/

/**
 * The curriculum files per degree, current ones first with older editions folded away. The MSc column also lists each
 * specialisation with its curriculum and course chart; the BSc's charts are already among its files.
 */
export function Documents({ department }: { department: Department }) {
  const editing = useEditing();
  const byDegree = (degree: DepartmentDocument["degree"]) =>
    department.documents.filter((document) => document.degree === degree);
  const mscTracks = department.fields
    .flatMap((field) => field.tracks)
    // While editing every one stays, or a track that lost its files could never get them back.
    .filter((track) => track.degree === "msc" && (track.planUrl || track.chartUrl || editing));
  if (department.documents.length === 0 && mscTracks.length === 0 && !editing) return null;

  return (
    <section
      id="department-documents"
      aria-labelledby="department-documents-title"
      className="mx-auto max-w-site scroll-mt-6 px-gutter py-section"
    >
      <RuledHeading id="department-documents-title" number={5} title={m.department_documents_title()} />

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <DegreeFiles
          departmentId={department.id}
          degree="bsc"
          title={m.department_degree_bsc()}
          documents={byDegree("bsc")}
          tracks={[]}
        />
        <DegreeFiles
          departmentId={department.id}
          degree="msc"
          title={m.department_degree_msc()}
          documents={byDegree("msc")}
          tracks={mscTracks}
        />
      </div>
    </section>
  );
}

/*===== Degree Files =====*/

/** One degree's column; nothing when it has neither files nor specialisations with their own. */
function DegreeFiles({
  departmentId,
  degree,
  title,
  documents,
  tracks,
}: {
  departmentId: string;
  degree: Degree;
  title: string;
  documents: DepartmentDocument[];
  tracks: DepartmentTrack[];
}) {
  const editing = useEditing();
  if (documents.length === 0 && tracks.length === 0 && !editing) return null;
  const current = documents.filter((document) => !document.archived);
  const archived = documents.filter((document) => document.archived);

  return (
    <div>
      <h3 className="text-h4">{title}</h3>
      <ItemGroup variant="ruled" className="mt-4">
        {current.map((document) => (
          <DocumentRow key={document.id} document={document} />
        ))}
        {tracks.map((track) => (
          <TrackRow key={track.id} track={track} />
        ))}
      </ItemGroup>
      <div className="mt-3 empty:hidden">
        <AddFile
          formats={DOCUMENT_FORMATS}
          add={({ title: fileTitle, file }) =>
            orpc.department.addDocument.call({ departmentId, degree, title: fileTitle, file })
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

/*===== Document Row =====*/

function DocumentRow({ document }: { document: DepartmentDocument }) {
  const editing = useEditing();

  return (
    <FileRow
      title={<Editable target="document.title" id={document.id} value={document.title} />}
      url={document.url}
      format={document.format}
      controls={
        editing && (
          <>
            <EditableFile target="document.file" id={document.id} hasFile label={m.edit_file_change()} />
            <RemoveFile name={document.title} remove={() => orpc.department.removeDocument.call({ id: document.id })} />
          </>
        )
      }
    />
  );
}

/*===== Track Row =====*/

function TrackRow({ track }: { track: DepartmentTrack }) {
  const editing = useEditing();

  return (
    <li>
      <Item className="flex-wrap">
        <ItemContent>
          <ItemTitle>
            <Editable target="track.name" id={track.id} value={track.name} />
          </ItemTitle>
          {(track.note || editing) && (
            <ItemDescription>
              <Editable target="track.note" id={track.id} value={track.note} />
            </ItemDescription>
          )}
        </ItemContent>
        <ItemActions>
          {editing ? (
            <>
              <EditableFile
                target="track.plan"
                id={track.id}
                hasFile={Boolean(track.planUrl)}
                label={m.department_track_plan()}
                icon={FileTextIcon}
              />
              <EditableFile
                target="track.chart"
                id={track.id}
                hasFile={Boolean(track.chartUrl)}
                label={m.department_track_chart()}
                icon={DownloadIcon}
              />
              <RemoveFile
                name={track.name}
                details={m.department_track_remove_details()}
                remove={() => orpc.department.removeTrack.call({ id: track.id })}
              />
            </>
          ) : (
            <>
              {track.planUrl && (
                <SiteLink
                  href={track.planUrl}
                  aria-label={m.department_track_plan_label({ track: track.name })}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <FileTextIcon data-icon="inline-start" />
                  {m.department_track_plan()}
                </SiteLink>
              )}
              {track.chartUrl && (
                <SiteLink
                  href={track.chartUrl}
                  aria-label={m.department_track_chart_label({ track: track.name })}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <DownloadIcon data-icon="inline-start" />
                  {m.department_track_chart()}
                </SiteLink>
              )}
            </>
          )}
        </ItemActions>
      </Item>
    </li>
  );
}
