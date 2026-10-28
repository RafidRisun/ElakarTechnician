/**
 * Course Studio transport and named endpoint functions. Its separate cookie
 * realm carries administrator-only drafts/answer keys and structured validation issues.
 */
import { API_URL } from "@/lib/api";
import { ApiError } from "@/lib/http/api-error";
import { requestJson, type RequestOptions } from "@/lib/http/request";
import type {
  AdminCourse,
  AdminCourseDetail,
  AdminCourseSummary,
  AdminIssue,
  AdminUser,
} from "./admin-model";

export class AdminApiError extends ApiError {
  constructor(
    code: string,
    status = 0,
    public issues: AdminIssue[] = [],
  ) {
    super(code, status);
  }
}

// Admin authentication has its own cookie and never expires the provider realm.
export async function adminApi<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  try {
    return await requestJson<T>(`${API_URL}/api/admin${path}`, {
      ...options,
      credentials: "include",
      headers: { "X-Elakar-Client": "web" },
      createError: (code, status, payload) =>
        new AdminApiError(
          code,
          status,
          Array.isArray(payload.issues) ? (payload.issues as AdminIssue[]) : [],
        ),
    });
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    if (error instanceof ApiError)
      throw new AdminApiError(error.code, error.status);
    throw error;
  }
}

export const getAdminSession = (signal?: AbortSignal) =>
  adminApi<AdminUser>("/session", { signal });
export const loginAdmin = (username: string, password: string) =>
  adminApi<AdminUser>("/login", {
    method: "POST",
    body: { username: username.trim(), password },
  });
export const logoutAdmin = () => adminApi<void>("/logout", { method: "POST" });
export const changeAdminPassword = (
  currentPassword: string,
  newPassword: string,
) =>
  adminApi<AdminUser>("/password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
export const getAdminCourses = (signal?: AbortSignal) =>
  adminApi<AdminCourseSummary[]>("/courses", { signal });
export const getAdminCourse = (id: string, signal?: AbortSignal) =>
  adminApi<AdminCourseDetail>(`/courses/${encodeURIComponent(id)}`, { signal });
export const createAdminCourse = (course: AdminCourse) =>
  adminApi<AdminCourseDetail>("/courses", { method: "POST", body: { course } });
// Send the version of the confirmed snapshot being edited. The API rejects
// a stale save/publish instead of silently overwriting another author's changes.
export const saveAdminCourse = (course: AdminCourse, version: number) =>
  adminApi<AdminCourseDetail>(`/courses/${encodeURIComponent(course.id)}`, {
    method: "PUT",
    body: { course, version },
  });
export const publishAdminCourse = (id: string, version: number) =>
  adminApi<AdminCourseDetail>(`/courses/${encodeURIComponent(id)}/publish`, {
    method: "POST",
    body: { version },
  });
export const uploadAdminImage = (base64: string) =>
  adminApi<{ src: string; width: number; height: number }>("/images", {
    method: "POST",
    body: { base64 },
  });
