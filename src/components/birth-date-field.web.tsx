import { useI18n } from "@/context/i18n-context";
import {
  isoBirthDate,
  privateDetailsDraft,
  utcToday,
} from "@/lib/private-details";
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "./app-ui";
import type { BirthDateFieldProps } from "./birth-date-field";

export default function BirthDateField({
  value,
  onChange,
  disabled = false,
}: BirthDateFieldProps) {
  const { language, t } = useI18n();
  return (
    <View style={tw`mb-4`}>
      <AppText style={tw`text-sm font-medium text-gray-700 mb-2`}>
        {t("dateOfBirth")}
      </AppText>
      <input
        type="date"
        aria-label={t("dateOfBirth")}
        lang={language === "bn" ? "bn-BD" : "en-GB"}
        min="0001-01-01"
        max={utcToday()}
        value={isoBirthDate(value) ?? ""}
        disabled={disabled}
        onChange={(event) =>
          onChange(
            privateDetailsDraft({ dateOfBirth: event.currentTarget.value })
              .dateOfBirth,
          )
        }
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          height: 56,
          border: "1px solid #e5e7eb",
          borderRadius: 0,
          padding: "0 16px",
          backgroundColor: "white",
          color: "#18181b",
          fontSize: 16,
          fontFamily:
            language === "en" ? "Arial, Helvetica, sans-serif" : "system-ui",
          colorScheme: "light",
        }}
      />
    </View>
  );
}
