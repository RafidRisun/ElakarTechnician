import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useProviderSession } from "@/features/auth/provider-session";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/http/api-error";
import { getInvoice, getInvoices } from "./learning-api";
import { learningKeys } from "./learning-cache";

export function useBadgePaymentMode() {
  const focused = useIsFocused();
  const { profile } = useProviderSession();
  return useQuery({
    queryKey: ["public", "badge-payment-mode"],
    enabled: !!profile && focused,
    queryFn: async ({ signal }) => {
      const { badgePaymentMode } = await api<{ badgePaymentMode?: string }>(
        "/config",
        { signal },
      );
      if (badgePaymentMode === "manual" || badgePaymentMode === "demo")
        return badgePaymentMode;
      throw new ApiError("service_unavailable", 503);
    },
  });
}

export function useBadgeInvoices(manualMode: boolean) {
  const { profile, generation } = useProviderSession();
  const focused = useIsFocused();
  return useQuery({
    queryKey: learningKeys({ generation, providerId: profile?.id ?? "" })
      .invoices,
    enabled: !!profile && focused && manualMode,
    queryFn: ({ signal }) => getInvoices(signal),
  });
}

export function useBadgeInvoice(reference: string, manualMode: boolean) {
  const { profile, generation } = useProviderSession();
  const focused = useIsFocused();
  return useQuery({
    queryKey: learningKeys({
      generation,
      providerId: profile?.id ?? "",
    }).invoice(reference),
    enabled: !!profile && focused && manualMode,
    queryFn: ({ signal }) => getInvoice(reference, signal),
  });
}
