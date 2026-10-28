/**
 * Browser-select implementation of the shared admin choice-field contract.
 * Its labels follow the active interface language while option values retain stable domain keys.
 */
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import type { AdminSelectProps } from "./select-field";
import { useI18n } from "@/context/i18n-context";
export default function AdminSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  testID,
}: AdminSelectProps) {
  const { language } = useI18n();
  return (
    <View style={tw`gap-2 flex-1`}>
      <AppText style={tw`text-sm font-medium text-slate-700`}>{label}</AppText>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        data-testid={testID}
        onChange={(event) => onChange(event.currentTarget.value)}
        style={{
          width: "100%",
          minWidth: 0,
          minHeight: 46,
          boxSizing: "border-box",
          padding: "10px 12px",
          border: "1px solid #CBD5E1",
          borderRadius: 0,
          fontSize: 16,
          color: "#0F172A",
          backgroundColor: "#fff",
          fontFamily:
            language === "en" ? "Arial, Helvetica, sans-serif" : "system-ui",
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </View>
  );
}
