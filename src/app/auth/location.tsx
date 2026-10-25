import { ProviderLocationPicker } from "@/components/provider-location-picker";
import { SignupGuard, SignupProgress } from "@/components/signup-step";
import { useI18n } from "@/context/i18n-context";
import { useSignup } from "@/context/signup-context";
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
