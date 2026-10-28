/**
 * Registration step 4 connects the signup draft to the shared provider map.
 * Confirmation stores a matching pin and detected public area before the photo step.
 */
import { ProviderLocationPicker } from "@/features/location/provider-location-picker";
import { SignupGuard, SignupProgress } from "@/features/auth/signup-step";
import { useI18n } from "@/context/i18n-context";
import { useSignup } from "@/features/auth/signup-flow";
import { useRouter } from "expo-router";

export default function SignupLocation() {
  return (
    <SignupGuard step={3}>
      <LocationContent />
    </SignupGuard>
  );
}

function LocationContent() {
  const { draft, update } = useSignup();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <ProviderLocationPicker
      value={draft.location}
      onChange={(location) => update({ location, area: "" })}
      continueLabel={t("signupLocationContinue")}
      panelContent={<SignupProgress step={4} />}
      onConfirm={(location, area) => {
        update({ location, area });
        router.push("/auth/photo");
      }}
    />
  );
}
