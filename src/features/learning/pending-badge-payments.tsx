/**
 * Profile recovery entry points for owned qualifying unpaid attempts. The API
 * list determines eligibility; each button explicitly opens the payment-mode result screen.
 */
import { Button } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { usePendingBadges } from "./use-learning-resources";
import { useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export function PendingBadgePayments({ disabled }: { disabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { data: pending, error, loading, reload } = usePendingBadges();
  if (loading) return <Loading />;
  if (error)
    return (
      <View>
        <ErrorNotice code={error} />
        <Button
          label={t("retry")}
          disabled={disabled}
          variant="secondary"
          onPress={reload}
        />
      </View>
    );
  if (!pending?.length) return null;
  return (
    <View style={tw`gap-3 mb-5`}>
      {pending.map((attempt) => (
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
