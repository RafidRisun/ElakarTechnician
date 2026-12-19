/**
 * Course Studio server-state hooks and confirmed write coordination. Keys include
 * admin ID/generation; unsaved authoring content stays in editor state rather than Query.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  applyPdfImport,
  createAdminCourse,
  getAdminCourse,
  getAdminCourses,
  publishAdminCourse,
  saveAdminCourse,
} from "./admin-api";
import {
  adminQueryKeys,
  adminSessionScope,
  commitAdminDetail,
} from "./admin-cache";
import type { AdminCourse } from "./admin-model";
import { useAdmin } from "./admin-session";

export function useAdminCourses() {
  const { user, generation } = useAdmin();
  return useQuery({
    queryKey: adminQueryKeys.courses(generation, user?.id ?? ""),
    enabled: !!user && !user.mustChangePassword,
    queryFn: ({ signal }) => getAdminCourses(signal),
  });
}

export function useAdminCourse(id: string) {
  const { user, generation } = useAdmin();
  return useQuery({
    queryKey: adminQueryKeys.course(generation, user?.id ?? "", id),
    enabled: !!user && !user.mustChangePassword && !!id,
    queryFn: ({ signal }) => getAdminCourse(id, signal),
  });
}

/** Writes stay imperative so editable content never becomes retained mutation variables. */
export function useAdminCourseActions() {
  const client = useQueryClient();
  const { user, generation } = useAdmin();
  const scope = adminSessionScope(client);
  // Capture this render's admin/generation before sending. commitAdminDetail
  // rejects late responses after expiry/login and cancels competing detail reads.
  const commit = async (
    request: () => ReturnType<typeof createAdminCourse>,
    published = false,
  ) => {
    if (!user || !scope.isCurrent(generation)) return null;
    const detail = await request();
    return (await commitAdminDetail(
      client,
      scope,
      generation,
      user.id,
      detail,
      published,
    ))
      ? detail
      : null;
  };
  return {
    apply: (id: string, operation: string, version: number, lesson?: number) =>
      commit(() => applyPdfImport(id, operation, version, lesson)),
    create: (course: AdminCourse) => commit(() => createAdminCourse(course)),
    save: (course: AdminCourse, version: number) =>
      commit(() => saveAdminCourse(course, version)),
    publish: (id: string, version: number) =>
      commit(() => publishAdminCourse(id, version), true),
  };
}
