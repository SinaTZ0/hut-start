import { articleDraftContract } from "#/orpc/article-draft/contract";
import { calendarContract } from "#/orpc/calendar/contract";
import { captchaContract } from "#/orpc/captcha/contract";
import { consultationContract } from "#/orpc/consultation/contract";
import { directoryContract } from "#/orpc/directory/contract";
import { feedbackContract } from "#/orpc/feedback/contract";
import { formContract } from "#/orpc/form/contract";
import { generalImageContract } from "#/orpc/general-image/contract";
import { heroSlideContract } from "#/orpc/hero-slide/contract";
import { homeFeedContract } from "#/orpc/home-feed/contract";
import { inboxContract } from "#/orpc/inbox/contract";
import { libraryContract } from "#/orpc/library/contract";
import { mediaContract } from "#/orpc/media/contract";
import { noteContract } from "#/orpc/note/contract";
import { sessionContract } from "#/orpc/session/contract";
import { siteContract } from "#/orpc/site/contract";
import { studioContract } from "#/orpc/studio/contract";
import { pageContract } from "#/orpc/page/contract";
import { pageMetaContract } from "#/orpc/page-meta/contract";

/*===== API Contract =====*/
// Source of truth for the API. The browser client is typed from this, never from the router.
export const contract = {
  articleDraft: articleDraftContract,
  calendar: calendarContract,
  captcha: captchaContract,
  consultation: consultationContract,
  directory: directoryContract,
  page: pageContract,
  pageMeta: pageMetaContract,
  feedback: feedbackContract,
  form: formContract,
  generalImage: generalImageContract,
  heroSlide: heroSlideContract,
  homeFeed: homeFeedContract,
  inbox: inboxContract,
  library: libraryContract,
  media: mediaContract,
  note: noteContract,
  session: sessionContract,
  site: siteContract,
  studio: studioContract,
};
