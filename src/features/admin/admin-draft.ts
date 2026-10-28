/**
 * Separates an administrator working copy from its confirmed server snapshot and
 * version. Refreshes may update clean drafts; dirty edits keep their original save baseline.
 */
import type { AdminCourse, AdminCourseDetail } from "./admin-model";

export type AdminDraft = {
  ownerId: string;
  course: AdminCourse;
  confirmed: AdminCourseDetail;
  saved: string;
};

/** Only explicit reload/save or a clean working copy adopts a server snapshot. */
export function adoptAdminDetail(
  ownerId: string,
  detail: AdminCourseDetail,
): AdminDraft {
  return {
    ownerId,
    course: JSON.parse(JSON.stringify(detail.course)) as AdminCourse,
    confirmed: detail,
    saved: JSON.stringify(detail.course),
  };
}

export function isAdminDraftDirty(draft: AdminDraft): boolean {
  return JSON.stringify(draft.course) !== draft.saved;
}

// Same-owner dirty content keeps its original confirmed version too: adopting
// only a newer version would allow old edits to bypass the intended conflict check.
export function receiveAdminDetail(
  draft: AdminDraft | null,
  ownerId: string,
  detail: AdminCourseDetail,
): AdminDraft {
  if (draft?.ownerId === ownerId && isAdminDraftDirty(draft)) return draft;
  return adoptAdminDetail(ownerId, detail);
}
