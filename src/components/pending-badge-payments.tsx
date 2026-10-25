import { Button } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useApp } from "@/context/app-context";
import { useI18n } from "@/context/i18n-context";
import { useApiResource } from "@/hooks/use-api-resource";
import { Attempt } from "@/lib/api";
import { useIsFocused, useRouter } from "expo-router";
import { View } from "react-native";
import tw from "twrnc";

export function PendingBadgePayments({ disabled }: { disabled: boolean }) {
  const { profile } = useApp();
  const { t } = useI18n();
  const router = useRouter();
  const focused = useIsFocused();
  const {
    data: pending,
    error,
    loading,
    reload,
  } = useApiResource<Attempt[]>(
    focused && profile ? "/me/pending-badges" : null,
    `${profile?.id}:${profile?.badges.join(",")}`,
  );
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
