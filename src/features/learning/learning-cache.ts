/**
 * Applies confirmed learning writes to account/generation-scoped Query entries.
 * It cancels competing reads and invalidates related snapshots without inventing progress.
 */
import type { QueryClient } from "@tanstack/react-query";
import type { BadgeType } from "@/domain/services";
import type { ProviderProfile } from "@/features/profile/profile-model";
import { queryKeys } from "@/lib/query/keys";
import type { Attempt, Course } from "./learning-model";

export type LearningOwner = {
  generation: number;
  providerId: string;
  isCurrentSession: () => boolean;
};

export function learningKeys(
  owner: Pick<LearningOwner, "generation" | "providerId">,
) {
  // Provider ID prevents cross-account reuse; generation prevents a previous
  // login's pending work from populating a replacement login for that same account.
  const base = queryKeys.provider(owner.generation, owner.providerId);
  return {
    course: (badge: string) => [...base, "course", badge] as const,
    attempt: (id: string) => [...base, "attempts", id] as const,
    pending: [...base, "pending-badges"] as const,
    safetyPilot: [...base, "safety-pilot"] as const,
    invoices: [...base, "invoices"] as const,
    invoice: (reference: string) => [...base, "invoices", reference] as const,
  };
}

export async function applyLessonCompletion(
  client: QueryClient,
  owner: LearningOwner,
  course: Course,
  progress: { completed: number },
) {
  if (!owner.isCurrentSession()) return;
  const key = learningKeys(owner).course(course.badge);
  await client.cancelQueries({ queryKey: key, exact: true });
  if (!owner.isCurrentSession()) return;
  // A completion for an older publication must not change a newly fetched
  // course revision, even when badge and account still match.
  client.setQueryData<Course>(key, (current) =>
    current && current.id === course.id && current.revision === course.revision
      ? { ...current, completed: progress.completed }
      : current,
  );
  // The module revalidates when navigation returns to it.
  void client.invalidateQueries({
    queryKey: key,
    exact: true,
    refetchType: "none",
  });
}

export async function applyQuizAttempt(
  client: QueryClient,
  owner: LearningOwner,
  attempt: Attempt,
) {
  if (!owner.isCurrentSession()) return;
  const keys = learningKeys(owner);
  // Stop older reads before caching the confirmed attempt. Recheck session
  // authority afterward because cancellation itself yields to other asynchronous work.
  await Promise.all([
    client.cancelQueries({ queryKey: keys.attempt(attempt.id), exact: true }),
    client.cancelQueries({ queryKey: keys.course(attempt.badge), exact: true }),
    client.cancelQueries({ queryKey: keys.pending, exact: true }),
  ]);
  if (!owner.isCurrentSession()) return;
  client.setQueryData(keys.attempt(attempt.id), attempt);
  // Both grades change progress. Refocus reads the server's reread boundary and
  // passed groups rather than deriving either from this single attempt.
  void client.invalidateQueries({
    queryKey: keys.course(attempt.badge),
    exact: true,
    refetchType: "none",
  });
  void client.invalidateQueries({
    queryKey: keys.pending,
    exact: true,
    refetchType: "none",
  });
}

export async function refreshChangedCourse(
  client: QueryClient,
  owner: LearningOwner,
  badge: BadgeType,
) {
  if (!owner.isCurrentSession()) return;
  const keys = learningKeys(owner);
  void client.invalidateQueries({
    queryKey: keys.pending,
    exact: true,
    refetchType: "none",
  });
  await client.invalidateQueries({ queryKey: keys.course(badge), exact: true });
}

// One successful simulation changes the owned profile, attempt and recovery
// list together in memory, then refreshes public discovery so its badge ranking can change.
export async function applyBadgePayment(
  client: QueryClient,
  owner: LearningOwner,
  attempt: Attempt,
  profile: ProviderProfile,
) {
  if (!owner.isCurrentSession() || profile.id !== owner.providerId) return;
  const keys = learningKeys(owner);
  await Promise.all([
    client.cancelQueries({ queryKey: keys.attempt(attempt.id), exact: true }),
    client.cancelQueries({ queryKey: keys.pending, exact: true }),
    client.cancelQueries({
      queryKey: queryKeys.providerSession(owner.generation),
      exact: true,
    }),
  ]);
  if (!owner.isCurrentSession()) return;
  client.setQueryData(queryKeys.providerSession(owner.generation), profile);
  client.setQueryData(keys.attempt(attempt.id), { ...attempt, paid: true });
  client.setQueryData<Attempt[]>(keys.pending, (current) =>
    current?.filter((item) => item.id !== attempt.id),
  );
  void client.invalidateQueries({
    queryKey: keys.attempt(attempt.id),
    exact: true,
    refetchType: "none",
  });
  void client.invalidateQueries({
    queryKey: keys.pending,
    exact: true,
    refetchType: "none",
  });
  void client.invalidateQueries({ queryKey: ["public", "providers"] });
}
