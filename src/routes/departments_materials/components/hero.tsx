import { ArrowLeftIcon } from "lucide-react";
import type { CSSProperties } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "#/components/primitive/breadcrumb/breadcrumb";
import { buttonVariants } from "#/components/primitive/button/button.styles";
import { SiteLink } from "#/components/shared/site-link/site-link";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable } from "#/components/shared/editable/editable";
import { formatNumber } from "#/lib/locale";
import { usePageNames } from "#/lib/page-names";
import { page } from "#/lib/pages";
import type { Drawings } from "#/lib/university/drawings";
import { DEPARTMENTS_HREF } from "#/lib/university/navigation";
import { m } from "#/paraglide/messages";
import { admitsStudents, at, type DepartmentContent, type Member, PAGE_ID } from "../content";

/*===== Hero =====*/

/**
 * The department's heading over its signature drawing, with the lede, the two ways into the page, and its figures set as
 * dimension lines.
 */
export function Hero({
  content,
  faculty,
  labCount,
  drawings,
}: {
  content: DepartmentContent;
  faculty: Member[];
  /** From the labs page's document. */
  labCount: number;
  drawings: Drawings | null;
}) {
  const editing = useEditing();
  const names = usePageNames();
  const fields = content.fields.items;
  const tracks = fields.flatMap((field) => field.tracks);
  const figures = [
    { label: m.department_stat_students, value: content.studentCount, approximate: true },
    { label: m.department_stat_faculty, value: faculty.length },
    { label: m.department_stat_bsc, value: tracks.filter((track) => track.degree === "bsc").length },
    { label: m.department_stat_msc, value: tracks.filter((track) => track.degree === "msc").length },
    { label: m.department_stat_labs, value: labCount },
    // The student count is typed in, so it stays while editing even with no number yet. The others are counted.
  ].filter((figure) => figure.value || (figure.approximate && editing));

  return (
    <section aria-labelledby="department-title" className="relative isolate overflow-hidden">
      {/*===== Drawing =====*/}
      {/* Fainter on phones, where the title covers more of it. The drawing's empty side is the start in Persian, so
          English mirrors it. */}
      {drawings && (
        <div
          aria-hidden
          style={{ "--art": `url("${drawings.hero}")` } as CSSProperties}
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-art-hero art-sheet opacity-60 md:opacity-100 ltr:-scale-x-100"
        />
      )}

      <div className="mx-auto max-w-site px-gutter pt-8 pb-section md:pt-14">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<SiteLink href="/" />}>{m.nav_tab_home()}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<SiteLink href={DEPARTMENTS_HREF} />}>
                {m.nav_education_departments()}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {/* The registry's name, as menus and lists give it; the heading below is the page's own. */}
              <BreadcrumbPage>{names.name(page(PAGE_ID))}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/*===== Title =====*/}
        <div className="mt-10 max-w-3xl md:mt-16">
          <h1 id="department-title" className="text-display-xl">
            <Editable target={at("title")} value={content.title} />
          </h1>
          <p className="mt-8 max-w-xl text-body-lg text-muted-foreground">
            <Editable target={at("lede")} value={content.lede} />
          </p>

          <div className="mt-9 flex flex-wrap gap-3">
            {fields.length > 0 && (
              <a href="#department-fields" className={buttonVariants({ variant: "highlight", size: "lg" })}>
                {admitsStudents(fields) ? m.department_cta_fields() : m.department_cta_areas()}
                <ArrowLeftIcon data-icon="inline-end" className="ltr:-scale-x-100" />
              </a>
            )}
            {faculty.length > 0 && (
              <a href="#department-faculty" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {m.department_cta_faculty()}
              </a>
            )}
          </div>
        </div>

        {/*===== Figures =====*/}
        {/* Each figure hangs from a dimension line, the drawing's own way of giving a measure. */}
        <dl className="mt-16 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:mt-24 lg:grid-cols-5">
          {figures.map((figure) => (
            <div key={figure.label()} className="flex flex-col">
              <span
                aria-hidden
                className="relative block h-3 border-x border-border-strong before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-border-strong"
              />
              <dt className="order-last mt-1 text-body-sm text-muted-foreground">{figure.label()}</dt>
              <dd className="mt-3 text-stat text-heading">
                {figure.approximate && editing ? (
                  <Editable
                    target={at("studentCount")}
                    value={figure.value ? formatNumber(figure.value, { useGrouping: false }) : ""}
                    className="inline-block"
                  />
                ) : (
                  formatNumber(figure.value ?? 0)
                )}
                {figure.approximate && <span className="text-highlight-text">+</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
