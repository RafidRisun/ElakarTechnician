/**
 * Shared controlled form and read-only view for private provider details.
 * The surrounding signup/profile workflow owns draft changes and saving; these fields must not be reused in public provider cards.
 */
import { useI18n } from "@/context/i18n-context";
import { PrivateDetailsDraft } from "@/lib/private-details";
import { Pressable, View } from "react-native";
import tw from "twrnc";
import { AppText, colors, Field, FieldLabel } from "./app-ui";
import BirthDateField from "./birth-date-field";
import InfoIcon from "./info-icon";
import type { InfoIconName } from "./info-icon.types";

export function PrivateDetailsForm({
  value,
  onChange,
  disabled = false,
}: {
  value: PrivateDetailsDraft;
  onChange: (value: Partial<PrivateDetailsDraft>) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  // Emit partial patches, not a separate form copy: the owning workflow retains
  // one draft across signup steps or navigation to the profile's map picker.
  return (
    <View>
      <AppText style={tw`text-xs text-gray-500 leading-5 mb-4`}>
        {t("privateDetailsHelp")}
      </AppText>
      <Field
        label={t("presentAddress")}
        icon="presentAddress"
        value={value.presentAddress}
        onChangeText={(presentAddress) => onChange({ presentAddress })}
        multiline
        maxLength={500}
        editable={!disabled}
      />
      <Field
        label={t("permanentAddress")}
        icon="permanentAddress"
        value={value.permanentAddress}
        onChangeText={(permanentAddress) => onChange({ permanentAddress })}
        multiline
        maxLength={500}
        editable={!disabled}
      />
      <Field
        label={t("optionalWorkshopAddress")}
        icon="workshop"
        value={value.workshopAddress}
        onChangeText={(workshopAddress) => onChange({ workshopAddress })}
        multiline
        maxLength={500}
        editable={!disabled}
      />
      <FieldLabel label={t("gender")} icon="gender" />
      <View style={tw`flex-row flex-wrap mb-3`}>
        {(["male", "female", "other"] as const).map((gender) => (
          <Pressable
            key={gender}
            accessibilityRole="button"
            accessibilityState={{ selected: value.gender === gender, disabled }}
            disabled={disabled}
            onPress={() => onChange({ gender })}
            style={[
              tw`border px-4 py-3 mr-2 mb-2`,
              value.gender === gender
                ? { borderColor: colors.urmi, backgroundColor: colors.urmi }
                : tw`border-gray-200 bg-white`,
              disabled && tw`opacity-50`,
            ]}
          >
            <AppText
              style={[
                tw`text-sm`,
                value.gender === gender ? tw`text-white` : tw`text-gray-700`,
              ]}
            >
              {t(gender)}
            </AppText>
          </Pressable>
        ))}
      </View>
      <BirthDateField
        value={value.dateOfBirth}
        onChange={(dateOfBirth) => onChange({ dateOfBirth })}
        disabled={disabled}
      />
      {/* <AppText style={tw`text-xs text-gray-500 mb-4`}>
        {t("birthDateHelp")}
      </AppText> */}
    </View>
  );
}

export function PrivateDetailsRead({ value }: { value: PrivateDetailsDraft }) {
  // Missing legacy values get translated placeholders instead of made-up details.
  const { t } = useI18n();
  const items: [InfoIconName, string, string][] = [
    ["presentAddress", t("presentAddress"), value.presentAddress],
    ["permanentAddress", t("permanentAddress"), value.permanentAddress],
    ["workshop", t("workshopAddress"), value.workshopAddress],
    ["gender", t("gender"), value.gender ? t(value.gender) : ""],
    ["birthDate", t("dateOfBirth"), value.dateOfBirth],
  ];
  return (
    <View style={tw`gap-3 mt-4`}>
      {items.map(([icon, label, text]) => (
        <View
          key={icon}
          testID={`profile-detail-${icon}`}
          style={tw`flex-row items-start gap-3`}
        >
          <InfoIcon name={icon} size={15} color={colors.urmi} />
          <View style={tw`flex-1 min-w-0`}>
            <AppText style={tw`text-xs text-gray-500 mb-1`}>{label}</AppText>
            <AppText selectable style={tw`text-sm text-gray-800`}>
              {text || t("notProvided")}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}
