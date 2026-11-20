import {
  cancelArticleDraftScheduleProcedure,
  createArticleDraftProcedure,
  deleteArticleDraftProcedure,
  discardArticleDraftProcedure,
  findArticleDraftForPageProcedure,
  getArticleDraftProcedure,
  previewArticleDraftProcedure,
  listArticleDraftsProcedure,
  publishArticleDraftProcedure,
  saveArticleDraftProcedure,
  scheduleArticleDraftProcedure,
  unpublishArticleDraftProcedure,
  uploadArticleFileProcedure,
  uploadArticlePhotoProcedure,
} from "#/orpc/article-draft/procedure";
import { createCaptchaChallengeProcedure } from "#/orpc/captcha/procedure";
import { submitConsultationProcedure } from "#/orpc/consultation/procedure";
import {
  createSemesterProcedure,
  getCurrentSemesterProcedure,
  getSemesterProcedure,
  listSemestersProcedure,
  makeSemesterCurrentProcedure,
  removeSemesterProcedure,
  saveSemesterProcedure,
} from "#/orpc/calendar/procedure";
import {
  createDirectoryUnitProcedure,
  getDirectoryUnitProcedure,
  getPhonebookProcedure,
  listDirectoryUnitsProcedure,
  moveDirectoryUnitProcedure,
  removeDirectoryUnitProcedure,
  saveDirectoryUnitProcedure,
} from "#/orpc/directory/procedure";
import { submitFeedbackProcedure } from "#/orpc/feedback/procedure";
import {
  closeFormProcedure,
  createFormProcedure,
  deleteFormProcedure,
  duplicateFormProcedure,
  exportFormProcedure,
  formAnswersProcedure,
  formResultsProcedure,
  getFormProcedure,
  listFormsProcedure,
  moveFormCloseDateProcedure,
  publishFormProcedure,
  readFormProcedure,
  saveFormProcedure,
  submitFormProcedure,
} from "#/orpc/form/procedure";
import {
  addGeneralImageProcedure,
  listGeneralImagesProcedure,
  removeGeneralImageProcedure,
} from "#/orpc/general-image/procedure";
import {
  addHeroSlideProcedure,
  listHeroSlidesProcedure,
  moveHeroSlideProcedure,
  removeHeroSlideProcedure,
  searchHeroCandidatesProcedure,
} from "#/orpc/hero-slide/procedure";
import {
  getArticleProcedure,
  getHomeFeedProcedure,
  listArchiveProcedure,
  listNewStudentPostsProcedure,
  listLatestInCategoryProcedure,
  syncHomeFeedProcedure,
} from "#/orpc/home-feed/procedure";
import { implementer } from "#/orpc/implementer.server";
import {
  answerInboxMessageProcedure,
  closeInboxMessageProcedure,
  getInboxMessageProcedure,
  inboxCountsProcedure,
  listInboxProcedure,
  trackInboxMessageProcedure,
} from "#/orpc/inbox/procedure";
import { getLibraryFormsProcedure, getLibrarySectionsProcedure } from "#/orpc/library/procedure";
import { uploadMediaProcedure } from "#/orpc/media/procedure";
import { createNoteProcedure, deleteNoteProcedure, listNotesProcedure } from "#/orpc/note/procedure";
import { viewerProcedure } from "#/orpc/session/procedure";
import { siteOriginProcedure } from "#/orpc/site/procedure";
import {
  attachmentProcedure,
  agreePlanProcedure,
  chooseRequestProcedure,
  createRequestProcedure,
  listRequestsProcedure,
  lookResultProcedure,
  removeRequestProcedure,
  renameRequestProcedure,
  reviewSubmitProcedure,
  sendMessageProcedure,
  startRequestProcedure,
  stopRequestProcedure,
  stopTurnProcedure,
  restoreVersionProcedure,
  submitRequestProcedure,
  watchChatProcedure,
} from "#/orpc/studio/procedure";
import {
  getPageProcedure,
  listPagesProcedure,
  listPageDatesProcedure,
  putPageFileProcedure,
  setPageValueProcedure,
} from "#/orpc/page/procedure";
import { listPageMetaProcedure, setPageMetaProcedure } from "#/orpc/page-meta/procedure";

/*===== API Router =====*/
// Assembled with the undecorated implementer (see `implementer.server.ts`).
export const router = implementer.router({
  articleDraft: {
    list: listArticleDraftsProcedure,
    get: getArticleDraftProcedure,
    preview: previewArticleDraftProcedure,
    findForPage: findArticleDraftForPageProcedure,
    create: createArticleDraftProcedure,
    save: saveArticleDraftProcedure,
    publish: publishArticleDraftProcedure,
    schedule: scheduleArticleDraftProcedure,
    cancelSchedule: cancelArticleDraftScheduleProcedure,
    unpublish: unpublishArticleDraftProcedure,
    discard: discardArticleDraftProcedure,
    delete: deleteArticleDraftProcedure,
    uploadPhoto: uploadArticlePhotoProcedure,
    uploadFile: uploadArticleFileProcedure,
  },
  calendar: {
    current: getCurrentSemesterProcedure,
    semesters: listSemestersProcedure,
    semester: getSemesterProcedure,
    createSemester: createSemesterProcedure,
    saveSemester: saveSemesterProcedure,
    makeCurrent: makeSemesterCurrentProcedure,
    removeSemester: removeSemesterProcedure,
  },
  captcha: {
    createChallenge: createCaptchaChallengeProcedure,
  },
  consultation: {
    submit: submitConsultationProcedure,
  },
  page: {
    get: getPageProcedure,
    list: listPagesProcedure,
    dates: listPageDatesProcedure,
    set: setPageValueProcedure,
    file: putPageFileProcedure,
  },
  pageMeta: {
    list: listPageMetaProcedure,
    set: setPageMetaProcedure,
  },
  generalImage: {
    list: listGeneralImagesProcedure,
    add: addGeneralImageProcedure,
    remove: removeGeneralImageProcedure,
  },
  directory: {
    phonebook: getPhonebookProcedure,
    units: listDirectoryUnitsProcedure,
    unit: getDirectoryUnitProcedure,
    createUnit: createDirectoryUnitProcedure,
    saveUnit: saveDirectoryUnitProcedure,
    moveUnit: moveDirectoryUnitProcedure,
    removeUnit: removeDirectoryUnitProcedure,
  },
  feedback: {
    submit: submitFeedbackProcedure,
  },
  form: {
    list: listFormsProcedure,
    get: getFormProcedure,
    create: createFormProcedure,
    save: saveFormProcedure,
    publish: publishFormProcedure,
    moveCloseDate: moveFormCloseDateProcedure,
    close: closeFormProcedure,
    duplicate: duplicateFormProcedure,
    delete: deleteFormProcedure,
    results: formResultsProcedure,
    answers: formAnswersProcedure,
    export: exportFormProcedure,
    read: readFormProcedure,
    submit: submitFormProcedure,
  },
  heroSlide: {
    list: listHeroSlidesProcedure,
    search: searchHeroCandidatesProcedure,
    add: addHeroSlideProcedure,
    move: moveHeroSlideProcedure,
    remove: removeHeroSlideProcedure,
  },
  homeFeed: {
    get: getHomeFeedProcedure,
    article: getArticleProcedure,
    list: listArchiveProcedure,
    newStudents: listNewStudentPostsProcedure,
    latest: listLatestInCategoryProcedure,
    sync: syncHomeFeedProcedure,
  },
  inbox: {
    counts: inboxCountsProcedure,
    list: listInboxProcedure,
    get: getInboxMessageProcedure,
    answer: answerInboxMessageProcedure,
    close: closeInboxMessageProcedure,
    track: trackInboxMessageProcedure,
  },
  library: {
    forms: getLibraryFormsProcedure,
    sections: getLibrarySectionsProcedure,
  },
  media: {
    upload: uploadMediaProcedure,
  },
  note: {
    list: listNotesProcedure,
    create: createNoteProcedure,
    delete: deleteNoteProcedure,
  },
  session: {
    viewer: viewerProcedure,
  },
  site: {
    origin: siteOriginProcedure,
  },
  studio: {
    requests: listRequestsProcedure,
    create: createRequestProcedure,
    choose: chooseRequestProcedure,
    agreePlan: agreePlanProcedure,
    start: startRequestProcedure,
    stop: stopRequestProcedure,
    remove: removeRequestProcedure,
    rename: renameRequestProcedure,
    send: sendMessageProcedure,
    stopTurn: stopTurnProcedure,
    restore: restoreVersionProcedure,
    attachment: attachmentProcedure,
    watch: watchChatProcedure,
    lookResult: lookResultProcedure,
    review: reviewSubmitProcedure,
    submit: submitRequestProcedure,
  },
});
