/**
 * Registration step 2 edits the shared private-details draft. Validation gates
 * the service step; no account request is sent from this screen.
 */
import { Button, Header, Screen } from "@/components/app-ui";
import { ErrorNotice } from "@/components/feedback";
import { PrivateDetailsForm } from "@/components/private-details";
import { SignupGuard, SignupProgress } from "@/features/auth/signup-step";
import { useI18n } from "@/context/i18n-context";
import { useSignup } from "@/features/auth/signup-flow";
import { privateDetailsError } from "@/lib/private-details";
import { useRouter } from "expo-router";
import { useState } from "react";

export default function DetailsStep() {
  return (
    <SignupGuard step={1}>
      <DetailsContent />
    </SignupGuard>
  );
}
function DetailsContent() {
  const { draft, update, saving } = useSignup();
  const { t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <Screen scroll keyboard>
      <SignupProgress step={2} />
      <Header title={t("personalInformation")} />
      <PrivateDetailsForm
        value={draft}
        onChange={(fields) => {
          update(fields);
          setError(null);
        }}
        disabled={saving}
      />
      <ErrorNotice code={error} />
      <Button
        label={t("signupContinue")}
        disabled={saving}
        onPress={() => {
          const invalid = privateDetailsError(draft);
          if (invalid) {
            setError(invalid);
            return;
          }
          router.push("/auth/service");
        }}
      />
    </Screen>
  );
}
