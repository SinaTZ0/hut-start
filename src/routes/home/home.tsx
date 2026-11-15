import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { z } from "zod";

import { EditablePage, editSearchParam } from "#/components/shared/editable/edit-mode";
import { pageContentQuery } from "#/lib/content/query";
import { pageText } from "#/lib/page-names";
import { absoluteUrl, jsonLd, pageMeta } from "#/lib/seo";
import { orpc } from "#/orpc/client";
import { m } from "#/paraglide/messages";
import { localizeHref } from "#/paraglide/runtime";
import { Achievements } from "./components/achievements";
import { Arc } from "./components/arc";
import { Courses } from "./components/courses";
import { Glance } from "./components/glance";
import { Hero } from "./components/hero";
import { Incubator } from "./components/incubator";
import { NewsSection } from "./components/news-section";
import { SemesterSection } from "./components/semester-section";
import { ServiceRail } from "./components/service-rail";
import { Welcome } from "./components/welcome";
import { semesterState, todayInTehran } from "#/lib/university/semester";

/*===== Query =====*/
const homeFeedQuery = () => orpc.homeFeed.get.queryOptions();
const semesterQuery = () => orpc.calendar.current.queryOptions();

const EDIT_RELOADS = [pageContentQuery("home").queryKey];

/*===== Route =====*/
// The page's own text is its stored document (`src/content/home.ts`), which each section reads (`./content.ts`); what
// the sections list is the home feed's.

export const Route = createFileRoute("/_site-layout/")({
  validateSearch: z.object({ edit: editSearchParam }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pageContentQuery("home")),
      context.queryClient.ensureQueryData(homeFeedQuery()),
      context.queryClient.ensureQueryData(semesterQuery()),
    ]),
  // A public page: the full set of tags, plus structured data that tells search engines the site's name. Its title is
  // the site's name, which stays code; the admin may choose its description and image (docs/frontend/pages.md → Names).
  head: (args) => {
    const { description, image } = pageText({ args, id: "home" });
    return {
      ...pageMeta({ args, description, image }),
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: m.site_name(),
          url: absoluteUrl({ matches: args.matches, path: localizeHref("/") }),
        }),
      ],
    };
  },
  component: Home,
});

/*===== Styles =====*/

// The centred content column every section uses.
const columnClasses = "mx-auto max-w-site px-gutter";

/*===== Home =====*/

/**
 * The university's front door: the campus photo with the daily systems, news and notices, the semester, the glance
 * band, achievements, the incubator, open-education courses, and a welcome for new students.
 */
function Home() {
  const { data: feed } = useSuspenseQuery(homeFeedQuery());
  const { data: semester } = useSuspenseQuery(semesterQuery());
  // Today in Tehran, once per page view. The server and the browser agree on it except across midnight.
  const today = useMemo(() => todayInTehran(), []);
  // No semester only on a server whose calendar was never loaded: the hero then just links to the calendar.
  const state = useMemo(() => semester && semesterState({ events: semester.events, today }), [semester, today]);

  return (
    <EditablePage reloads={EDIT_RELOADS}>
      <Hero next={state?.nextMilestone} term={semester?.name} slides={feed.heroSlides}>
        <ServiceRail />
      </Hero>

      <Arc />
      <div className={`${columnClasses} pt-after-arc pb-section`}>
        <NewsSection today={today} news={feed.news} notices={feed.notices} />
      </div>
      {semester && state && (
        <div className="border-y bg-background-alt">
          <div className={`${columnClasses} py-section`}>
            <SemesterSection semester={semester} state={state} />
          </div>
        </div>
      )}

      <Glance spotlight={feed.spotlight} />
      <Arc tone="band" />

      <div className={`${columnClasses} pt-after-arc pb-section`}>
        <Achievements items={feed.achievements} />
      </div>
      <div className="border-y bg-background-alt">
        <div className={`${columnClasses} py-section`}>
          <Incubator items={feed.growth} />
        </div>
      </div>
      {/* Courses and Welcome share the page's background, so one padding frames both and a gap parts them. */}
      <div className={`${columnClasses} flex flex-col gap-section py-section`}>
        <Courses items={feed.courses} />
        <Welcome />
      </div>
    </EditablePage>
  );
}
