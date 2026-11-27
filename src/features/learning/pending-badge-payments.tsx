/**
 * Profile recovery entry points for owned qualifying unpaid attempts. The API
 * list determines eligibility; each button explicitly opens the payment-mode result screen.
 */
import { Button } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { usePendingBadges } from "./use-learning-resources";
import { useBadgeInvoices, useBadgePaymentMode } from "./use-badge-invoices";
import { errorCode } from "@/lib/http/api-error";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export function PendingBadgePayments({ disabled }: { disabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { data: pending, error, loading, reload } = usePendingBadges();
  const mode = useBadgePaymentMode();
  const manual = mode.data === "manual" && !mode.error;
  const invoices = useBadgeInvoices(manual);
  const readError =
    error ||
    (mode.error && errorCode(mode.error)) ||
    (manual && invoices.error && errorCode(invoices.error));
  const issued = manual ? (invoices.data ?? []) : [];
  const attempts = (pending ?? []).filter(
    (attempt) => !issued.some((invoice) => invoice.badge === attempt.badge),
  );
  return (
    <View style={tw`gap-3 mb-5`}>
      {(loading || mode.isPending || (manual && invoices.isPending)) && (
        <Loading />
      )}
      {readError && (
        <>
          <ErrorNotice code={readError} />
          <Button
            label={t("retry")}
            disabled={disabled}
            variant="secondary"
            onPress={() => {
              if (error) reload();
              if (mode.error) void mode.refetch();
              if (manual && invoices.error) void invoices.refetch();
            }}
          />
        </>
      )}
      {issued.map((invoice) => (
        <Button
          key={invoice.reference}
          label={`${t("invoiceView")} · ${t(invoice.badge)} · ${invoice.reference}`}
          disabled={disabled}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/badge-complete",
              params: { invoice: invoice.reference },
            })
          }
        />
      ))}
      {attempts.map((attempt) => (
        <Button
          key={attempt.id}
          label={`${t("resumePayment")} · ${t(attempt.badge)}`}
          disabled={disabled}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/badge-complete",
              params: {
                attempt: attempt.id,
                badge: attempt.badge,
                payment: "1",
              },
            })
          }
        />
      ))}
    </View>
  );
}
