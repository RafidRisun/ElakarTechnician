/**
 * Account-scoped attempt/pending readers and imperative learning writes. These
 * hooks connect API responses to cache updates guarded by the session that started them.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useProviderSession } from "@/features/auth/provider-session";
import { errorCode } from "@/lib/http/api-error";
import * as learningApi from "./learning-api";
import {
  applyBadgePayment,
  applyLessonCompletion,
  applyQuizAttempt,
  learningKeys,
  refreshChangedCourse,
  type LearningOwner,
} from "./learning-cache";
import type { Attempt, Course } from "./learning-model";

export function usePendingBadges() {
  const { profile, generation, isCurrentSession } = useProviderSession();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: learningKeys({ generation, providerId: profile?.id ?? "" })
      .pending,
    enabled: !!profile && focused,
    queryFn: ({ signal }) => learningApi.getPendingBadges(signal),
    staleTime: 0,
  });
  return {
    data: query.data,
    loading: !!profile && query.isPending,
    error: query.error ? errorCode(query.error) : null,
    reload: () => {
      if (profile && isCurrentSession()) void query.refetch();
    },
  };
}

// Attempt IDs come from navigation but the API authorizes ownership. Scope
// the cached response to the current provider and refetch it when the result route focuses.
export function useAttempt(id: string | undefined) {
  const { profile, generation, isCurrentSession } = useProviderSession();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: learningKeys({
      generation,
      providerId: profile?.id ?? "",
    }).attempt(id ?? ""),
    enabled: !!profile && !!id && focused,
    queryFn: ({ signal }) => learningApi.getAttempt(id!, signal),
    staleTime: 0,
  });
  return {
    data: query.data,
    loading: !!profile && !!id && query.isPending,
    error: id ? (query.error ? errorCode(query.error) : null) : "not_found",
    reload: () => {
      if (profile && id && isCurrentSession()) void query.refetch();
    },
  };
}

export function useLearningActions() {
  const client = useQueryClient();
  const { profile, generation, isCurrentSession } = useProviderSession();
  // Each invocation captures this render's generation guard. A late completion
  // cannot seed private data after sign-out, even after a cache cancellation await.
  const owner: LearningOwner = {
    generation,
    providerId: profile?.id ?? "",
    isCurrentSession,
  };
  const current = () => !!profile && isCurrentSession();
  // Revision/prerequisite rejection means the cached next step is no longer
  // authoritative. Refresh it before the screen offers another review/assessment action.
  const recoverCourse = async (course: Course, error: unknown) => {
    const code = errorCode(error);
    if (
      current() &&
      (code === "content_changed" || code === "review_lessons")
    ) {
      await refreshChangedCourse(client, owner, course.badge);
    }
  };
  return {
    completeLesson: async (
      course: Course,
      index: number,
      signal?: AbortSignal,
    ) => {
      if (!current()) return null;
      try {
        const progress = await learningApi.completeLesson(
          course,
          index,
          signal,
        );
        await applyLessonCompletion(client, owner, course, progress);
        return current() ? progress : null;
      } catch (error) {
        await recoverCourse(course, error);
        throw error;
      }
    },
    submitQuizGroup: async (
      course: Course,
      answers: number[],
      signal?: AbortSignal,
      drawId?: string,
    ) => {
      if (!current()) return null;
      try {
        const attempt = await learningApi.submitQuizGroup(
          course,
          answers,
          signal,
          drawId,
        );
        await applyQuizAttempt(client, owner, attempt);
        return current() ? attempt : null;
      } catch (error) {
        await recoverCourse(course, error);
        throw error;
      }
    },
    payDemo: async (attempt: Attempt, signal?: AbortSignal) => {
      if (!current()) return null;
      const updated = await learningApi.payDemo(attempt.id, signal);
      await applyBadgePayment(client, owner, attempt, updated);
      return current() ? updated : null;
    },
    createInvoice: async (attempt: Attempt, signal?: AbortSignal) => {
      if (!current()) return null;
      const invoice = await learningApi.createInvoice(attempt.id, signal);
      if (!current()) return null;
      const keys = learningKeys(owner);
      client.setQueryData(keys.invoice(invoice.reference), invoice);
      void client.invalidateQueries({ queryKey: keys.invoices, exact: true });
      void client.invalidateQueries({ queryKey: keys.pending, exact: true });
      return invoice;
    },
    isCurrentSession: current,
  };
}
