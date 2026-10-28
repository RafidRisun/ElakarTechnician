/**
 * Administrator Query keys and confirmed-save/publication cache coordination.
 * Session generations belong to the application QueryClient and survive route remounts.
 */
import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import { SessionScope } from "@/lib/query/session-scope";
import type { AdminCourseDetail } from "./admin-model";

const scopes = new WeakMap<QueryClient, SessionScope>();

/** Keep the realm generation attached to this application client across route mounts. */
export function adminSessionScope(client: QueryClient): SessionScope {
  let scope = scopes.get(client);
  if (!scope) {
    scope = new SessionScope();
    scopes.set(client, scope);
  }
  return scope;
}

// Keep catalogue/detail snapshots separate by administrator and generation.
// Only confirmed server responses enter these caches; local drafts are cloned elsewhere.
export const adminQueryKeys = {
  courses: (generation: number, adminId: string) =>
    [...queryKeys.admin(generation, adminId), "courses"] as const,
  course: (generation: number, adminId: string, courseId: string) =>
    [...queryKeys.admin(generation, adminId), "courses", courseId] as const,
};

/** Late writes have no authority to seed data or invalidate a replacement session. */
export async function commitAdminDetail(
  client: QueryClient,
  scope: SessionScope,
  generation: number,
  adminId: string,
  detail: AdminCourseDetail,
  published = false,
): Promise<boolean> {
  if (!scope.isCurrent(generation)) return false;
  await client.cancelQueries({
    queryKey: adminQueryKeys.course(generation, adminId, detail.course.id),
    exact: true,
  });
  if (!scope.isCurrent(generation)) return false;
  client.setQueryData(
    adminQueryKeys.course(generation, adminId, detail.course.id),
    detail,
  );
  void client.invalidateQueries({
    queryKey: adminQueryKeys.courses(generation, adminId),
    exact: true,
  });
  // Saving a private draft does not affect learners. Publication invalidates
  // matching badge-course readers so they can discover the new published revision.
  if (published)
    void client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "provider" &&
        query.queryKey[3] === "course" &&
        query.queryKey[4] === detail.course.badge,
    });
  return true;
}
