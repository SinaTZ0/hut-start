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
  addDepartmentDocumentProcedure,
  addDepartmentLabFileProcedure,
  addDepartmentLabProcedure,
  getDepartmentProcedure,
  listDepartmentsProcedure,
  removeDepartmentDocumentProcedure,
  removeDepartmentLabFileProcedure,
  removeDepartmentLabProcedure,
  removeDepartmentTrackProcedure,
} from "#/orpc/department/procedure";
import { getPhonebookProcedure } from "#/orpc/directory/procedure";
import { editFieldProcedure, editFileProcedure } from "#/orpc/edit/procedure";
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
import { getLibraryFormsProcedure, getLibrarySectionsProcedure } from "#/orpc/library/procedure";
import { uploadMediaProcedure } from "#/orpc/media/procedure";
import { createNoteProcedure, deleteNoteProcedure, listNotesProcedure } from "#/orpc/note/procedure";
import { getOfficeProcedure, listOfficesProcedure } from "#/orpc/office/procedure";
import { viewerProcedure } from "#/orpc/session/procedure";
import { siteOriginProcedure } from "#/orpc/site/procedure";
import {
  addPageRowProcedure,
  getPageProcedure,
  listPagesProcedure,
  listPageDatesProcedure,
  putPageFileProcedure,
  removePageItemProcedure,
  setPageValueProcedure,
} from "#/orpc/page/procedure";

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
  captcha: {
    createChallenge: createCaptchaChallengeProcedure,
  },
  consultation: {
    submit: submitConsultationProcedure,
  },
  department: {
    get: getDepartmentProcedure,
    list: listDepartmentsProcedure,
    addLab: addDepartmentLabProcedure,
    removeLab: removeDepartmentLabProcedure,
    addDocument: addDepartmentDocumentProcedure,
    addLabFile: addDepartmentLabFileProcedure,
    removeDocument: removeDepartmentDocumentProcedure,
    removeLabFile: removeDepartmentLabFileProcedure,
    removeTrack: removeDepartmentTrackProcedure,
  },
  edit: {
    field: editFieldProcedure,
    file: editFileProcedure,
  },
  page: {
    get: getPageProcedure,
    list: listPagesProcedure,
    dates: listPageDatesProcedure,
    set: setPageValueProcedure,
    add: addPageRowProcedure,
    remove: removePageItemProcedure,
    file: putPageFileProcedure,
  },
  directory: {
    phonebook: getPhonebookProcedure,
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
  office: {
    get: getOfficeProcedure,
    list: listOfficesProcedure,
  },
  session: {
    viewer: viewerProcedure,
  },
  site: {
    origin: siteOriginProcedure,
  },
});
