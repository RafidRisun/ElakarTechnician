/**
 * Profile map substep with a local tentative pin. Only confirmation copies the
 * resolved pin/area into the editor draft; leaving the map discards unconfirmed changes.
 */
import { useState } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { Screen } from "@/components/app-ui";
import { Loading } from "@/components/feedback";
import { ProviderLocationPicker } from "@/features/location/provider-location-picker";
import { useI18n } from "@/context/i18n-context";
import { useProfileFlow } from "@/features/profile/profile-flow";

export default function ProfileLocationScreen() {
  const { busy } = useProfileFlow();
  const focused = useIsFocused();
  if (busy || !focused)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  return <LocationContent />;
}
function LocationContent() {
  const { draft, update } = useProfileFlow();
  // The map owns this tentative copy until onConfirm. It does not update the
  // profile draft merely because GPS, a suggestion or a map tap moved the pin.
  const [location, setLocation] = useState(draft.location);
  const { t } = useI18n();
  const router = useRouter();
  return (
    <ProviderLocationPicker
      value={location}
      onChange={setLocation}
      continueLabel={t("profileLocationContinue")}
      onConfirm={(point, area) => {
        update({ location: point, area });
        router.dismissTo("/profile/edit");
      }}
    />
  );
}
