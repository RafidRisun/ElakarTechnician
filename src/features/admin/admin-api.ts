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

export type PdfUpload = {
  id: string;
  name: string;
  edition: string;
  permission: string;
  size: number;
  checksum: string;
  received: number;
  completed: boolean;
};

export type PdfPage = {
  page: number;
  method: "text" | "mixed" | "ocr";
  state: "review" | "extracted" | "excluded";
  warning: string | null;
  text: string;
  concept?: string;
  parts?: {
    part: number;
    bytes: number;
    region: number[] | null;
    concepts: string;
  }[];
};

export type PdfImport = {
  id: string;
  draftVersion: number;
  state: "queued" | "working" | "ready" | "failed";
  result?: {
    code?: string;
    stage?: string;
    retryAt?: string;
    notes?: { en: string; bn: string };
    documents?: {
      id: string;
      name: string;
      state: "ready" | "review" | "failed" | "working";
      code?: string;
      pageCount?: number;
      processed?: number;
      review?: number;
      excluded?: number;
      pages?: PdfPage[];
    }[];
  };
};

const importsPath = (id: string) =>
  `/courses/${encodeURIComponent(id)}/pdf-imports`;
const uploadsPath = (id: string) =>
  `/courses/${encodeURIComponent(id)}/pdf-uploads`;

export const latestPdfImport = (id: string, signal?: AbortSignal) =>
  adminApi<{ import: PdfImport | null; available: boolean }>(importsPath(id), {
    signal,
  });

export const listPdfUploads = (
  id: string,
  version: number,
  signal: AbortSignal,
) => adminApi<PdfUpload[]>(`${uploadsPath(id)}?version=${version}`, { signal });

export const registerPdfUpload = (
  id: string,
  data: Omit<PdfUpload, "received" | "completed"> & { version: number },
  signal: AbortSignal,
) =>
  adminApi<PdfUpload>(uploadsPath(id), { method: "POST", body: data, signal });

export const writePdfChunk = (
  id: string,
  file: string,
  offset: number,
  body: Blob,
  signal: AbortSignal,
) =>
  adminApi<PdfUpload>(`${uploadsPath(id)}/${file}?offset=${offset}`, {
    method: "PUT",
    body,
    signal,
    timeoutMs: 90000,
  });

export const completePdfUpload = (
  id: string,
  file: string,
  signal: AbortSignal,
) =>
  adminApi<PdfUpload>(`${uploadsPath(id)}/${file}/complete`, {
    method: "POST",
    signal,
    timeoutMs: 120000,
  });

export const startPdfImport = (
  id: string,
  version: number,
  operation: string,
  uploads: string[],
  signal: AbortSignal,
) =>
  adminApi<PdfImport>(importsPath(id), {
    method: "POST",
    body: { version, operation, uploads },
    signal,
  });

export const readPdfPages = (
  id: string,
  operation: string,
  document: string,
  after: number,
  signal: AbortSignal,
) =>
  adminApi<{ pages: PdfPage[]; nextAfter: number | null }>(
    `${importsPath(id)}/${operation}/documents/${document}/pages?after=${after}`,
    { signal },
  );

export const applyPdfImport = (
  id: string,
  operation: string,
  version: number,
  lesson?: number,
) =>
  adminApi<AdminCourseDetail>(`${importsPath(id)}/${operation}/apply`, {
    method: "POST",
    body: { version, lesson },
  });
