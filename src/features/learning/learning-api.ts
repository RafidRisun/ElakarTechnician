/**
 * Owned learning HTTP calls for courses, review, quiz attempts and simulated
 * awards. Modular writes carry the publication revision so outdated content is rejected.
 */
import type { BadgeType } from "@/domain/services";
import type { ProviderProfile } from "@/features/profile/profile-model";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/http/api-error";
import { courseProgress } from "./course-progress";
import {
  isModularCourse,
  type Attempt,
  type BadgeInvoice,
  type Course,
  type QuizDraw,
} from "./learning-model";

export function getCourse(badge: BadgeType, signal?: AbortSignal) {
  return api<Course>("/courses/" + badge, { signal });
}

export function completeLesson(
  course: Course,
  index: number,
  signal?: AbortSignal,
) {
  // Bind a modular lesson completion to the content the provider actually read.
  // Legacy fixtures retain their original endpoint contract without a revision query.
  const revision = isModularCourse(course)
    ? "?revision=" + encodeURIComponent(course.revision ?? "")
    : "";
  return api<{ completed: number }>(
    "/courses/" + course.badge + "/lessons/" + index + revision,
    {
      method: "POST",
      signal,
    },
  );
}

export function startQuizDraw(
  course: Course,
  quizId: string,
  signal: AbortSignal,
) {
  return api<QuizDraw>(
    "/courses/" +
      course.badge +
      "/quizzes/" +
      encodeURIComponent(quizId) +
      "/draw?revision=" +
      encodeURIComponent(course.revision ?? ""),
    { method: "POST", signal },
  );
}

export async function submitQuizGroup(
  course: Course,
  answers: number[],
  signal?: AbortSignal,
  drawId?: string,
) {
  // Derive the due group from reviewed progress before sending answer indexes.
  // The server independently verifies prerequisites, revision and scoring.
  const { quiz, quizDue, finished } = courseProgress(course);
  if (!quizDue || finished) throw new ApiError("review_lessons", 409);
  const path =
    "/courses/" +
    course.badge +
    (quiz ? "/quizzes/" + encodeURIComponent(quiz.id) : "/quiz");
  return api<Attempt>(path, {
    method: "POST",
    body: isModularCourse(course)
      ? { answers, revision: course.revision, ...(drawId ? { drawId } : {}) }
      : { answers },
    signal,
  });
}

export function getAttempt(id: string, signal?: AbortSignal) {
  return api<Attempt>("/attempts/" + encodeURIComponent(id), { signal });
}

export function getPendingBadges(signal?: AbortSignal) {
  return api<Attempt[]>("/me/pending-badges", { signal });
}

export function payDemo(attemptId: string, signal?: AbortSignal) {
  return api<ProviderProfile>(
    "/attempts/" + encodeURIComponent(attemptId) + "/pay-demo",
    {
      method: "POST",
      body: { confirmSimulation: true },
      signal,
    },
  );
}

export function createInvoice(attemptId: string, signal?: AbortSignal) {
  return api<BadgeInvoice>(
    `/attempts/${encodeURIComponent(attemptId)}/invoice`,
    {
      method: "POST",
      signal,
    },
  );
}

export function getInvoice(reference: string, signal?: AbortSignal) {
  return api<BadgeInvoice>(`/me/invoices/${encodeURIComponent(reference)}`, {
    signal,
  });
}

export function getInvoices(signal?: AbortSignal) {
  return api<BadgeInvoice[]>("/me/invoices", { signal });
}
