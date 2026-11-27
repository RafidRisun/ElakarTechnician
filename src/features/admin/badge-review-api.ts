import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BadgeType, ServiceCategory } from "@/domain/services";
import type { BadgeInvoice } from "@/features/learning/learning-model";
import { queryKeys } from "@/lib/query/keys";
import { AdminApiError, adminApi } from "./admin-api";
import { useAdmin } from "./admin-session";

type ProviderPage = {
  items: {
    id: string;
    name: string;
    phone: string;
    latestInvoice: Pick<
      BadgeInvoice,
      "reference" | "badge" | "createdAt"
    > | null;
  }[];
  next: string | null;
};

export type ReviewBadge = {
  badge: BadgeType;
  current: {
    revision: string;
    title: string;
    titleBn: string;
    completed: boolean;
    lessonsReviewed: number;
    lessonCount: number;
    groupsPassed: number;
    groupCount: number;
  } | null;
  earlierPass: { attemptId: string; revision: string; passedAt: string } | null;
  invoice: BadgeInvoice | null;
};

export type ProviderReview = {
  id: string;
  name: string;
  phone: string;
  service: ServiceCategory;
  manualReview: boolean;
  badges: ReviewBadge[];
};

function useReviewQuery<T>(key: readonly string[], path: string) {
  const { user, generation, reloadSession, isCurrentGeneration } = useAdmin();
  const query = useQuery({
    queryKey: [
      ...queryKeys.admin(generation, user?.id ?? ""),
      "providers",
      ...key,
    ],
    enabled: !!user && !user.mustChangePassword,
    queryFn: ({ signal }) => adminApi<T>(path, { signal }),
  });
  const expired =
    query.error instanceof AdminApiError && query.error.status === 401;
  useEffect(() => {
    if (expired && isCurrentGeneration(generation)) void reloadSession();
  }, [expired, generation, isCurrentGeneration, reloadSession]);
  return query;
}

export function useReviewProviders(search: string, after: string) {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (after) params.set("after", after);
  return useReviewQuery<ProviderPage>(
    ["list", search, after],
    "/providers?" + params,
  );
}

export function useProviderReview(id: string) {
  return useReviewQuery<ProviderReview>(
    ["detail", id],
    "/providers/" + encodeURIComponent(id),
  );
}

export function updateReviewedBadge(id: string, invoice: BadgeInvoice) {
  return adminApi<{ enabled: boolean; version: number }>(
    `/providers/${encodeURIComponent(id)}/badges/${invoice.badge}`,
    {
      method: "PUT",
      body: {
        reference: invoice.reference,
        enabled: !invoice.enabled,
        version: invoice.version,
      },
    },
  );
}
