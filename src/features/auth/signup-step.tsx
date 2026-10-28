/**
 * Enforces registration prerequisites for focused stack entries, including deep
 * links, and renders the shared translated five-step progress label.
 */
import { useProviderSession } from "@/features/auth/provider-session";
import { ProviderEntryRedirect } from "@/features/auth/provider-entry-redirect";
import { useI18n } from "@/context/i18n-context";
import { credentialsError, useSignup } from "@/features/auth/signup-flow";
import { useClientReady } from "@/hooks/use-client-ready";
import { privateDetailsError } from "@/lib/private-details";
import { Redirect, useIsFocused, useRouter } from "expo-router";
import { PropsWithChildren } from "react";
import tw from "twrnc";
import { AppText, Button, Header, Screen } from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";

export function SignupGuard({
  step,
  children,
}: PropsWithChildren<{ step: 0 | 1 | 2 | 3 | 4 }>) {
  const ready = useClientReady();
  const focused = useIsFocused();
  const { loading, profile } = useProviderSession();
  const { draft, accountCreated, saving, completed, reset } = useSignup();
  const { t } = useI18n();
  const router = useRouter();
  // Retained stack entries must not redirect while another step is active.
  if (!focused) return null;
  if (!ready || loading)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (completed) return <ProviderEntryRedirect />;
  // Browser history can bypass native removal prevention. Never render an
  // editable earlier step while the flow-level submission is still running.
  if (saving && step !== 4) return <Redirect href="/auth/photo" />;
  if (accountCreated) {
    if (!profile)
      return (
        <Screen>
          <Header title={t("providerAccount")} />
          <ErrorNotice code="session_expired" />
          <Button
            label={t("signin")}
            onPress={() => {
              reset();
              router.replace({ pathname: "/auth", params: { mode: "signin" } });
            }}
          />
        </Screen>
      );
    return step === 4 ? children : <Redirect href="/auth/photo" />;
  }
  if (profile) return <ProviderEntryRedirect />;
  // A fresh deep link/reload has no persisted draft. Return to the first missing
  // prerequisite instead of accepting service/location supplied only by navigation.
  if (step > 0 && credentialsError(draft)) return <Redirect href="/auth" />;
  if (step > 1 && privateDetailsError(draft))
    return <Redirect href="/auth/details" />;
  if (step > 2 && !draft.service) return <Redirect href="/auth/service" />;
  if (step > 3 && (!draft.location || draft.area.trim().length < 2))
    return <Redirect href="/auth/location" />;
  return children;
}
export function SignupProgress({ step }: { step: number }) {
  const { t, formatNumber } = useI18n();
  return (
    <AppText
      accessibilityLiveRegion="polite"
      style={tw`text-xs text-gray-500 pt-3`}
    >
      {t("signupProgress", {
        step: formatNumber(step),
        total: formatNumber(5),
      })}
    </AppText>
  );
}
