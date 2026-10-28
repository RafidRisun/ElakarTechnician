/**
 * Adds reverse-geocoded area confirmation to the shared full-screen map for
 * signup/profile flows. Continue requires an area resolved for the current pin/language.
 */
import { AppText, Button } from "@/components/app-ui";
import LocationPicker from "@/features/location/location-picker";
import { useI18n } from "@/context/i18n-context";
import { useLocationArea } from "@/features/location/use-location-area";
import { Point } from "@/domain/location";
import { ReactNode } from "react";
import tw from "twrnc";

// Signup and profile editing share the same full-screen pin/area confirmation.
export function ProviderLocationPicker({
  value,
  onChange,
  onConfirm,
  continueLabel,
  panelContent,
}: {
  value: Point | null;
  onChange: (point: Point | null) => void;
  onConfirm: (point: Point, area: string) => void;
  continueLabel: string;
  panelContent?: ReactNode;
}) {
  const { t, language } = useI18n();
  const area = useLocationArea(value, language);
  return (
    <LocationPicker
      fullScreen
      value={value}
      onChange={onChange}
      continueLabel={continueLabel}
      continueDisabled={!area.area}
      selectionHint={t("signupPinSelected")}
      panelContent={
        <>
          {panelContent}
          {value && (
            <>
              <AppText style={tw`text-sm font-semibold text-gray-800`}>
                {t("approximateArea")}
              </AppText>
              <AppText
                testID="signup-detected-area"
                accessibilityLiveRegion="polite"
                style={tw`text-sm text-gray-700 leading-5`}
              >
                {area.loading ? t("signupAreaLoading") : area.area}
              </AppText>
              {area.failed && (
                <>
                  <AppText
                    accessibilityRole="alert"
                    style={tw`text-sm text-red-700 leading-5`}
                  >
                    {t("signupAreaUnavailable")}
                  </AppText>
                  <Button
                    label={t("retry")}
                    onPress={area.retry}
                    variant="secondary"
                  />
                </>
              )}
            </>
          )}
          <AppText style={tw`text-xs text-gray-500 leading-5`}>
            {t("publicLocationNote")}
          </AppText>
        </>
      }
      onContinue={(point) => {
        if (area.area) onConfirm(point, area.area);
      }}
    />
  );
}
