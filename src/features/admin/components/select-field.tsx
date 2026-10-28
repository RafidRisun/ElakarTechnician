/**
 * Native fallback and shared props for Course Studio choice fields. Native
 * shows buttons; the .web variant supplies the browser select with the same value callback.
 */
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import { AdminButton } from "./ui";
export type AdminSelectProps = {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  testID?: string;
};
export default function AdminSelect(props: AdminSelectProps) {
  return (
    <View style={tw`gap-2`}>
      <AppText>{props.label}</AppText>
      <View style={tw`flex-row flex-wrap gap-2`}>
        {props.options.map((option) => (
          <AdminButton
            key={option.value}
            label={option.label}
            onPress={() => props.onChange(option.value)}
            secondary={props.value !== option.value}
            disabled={props.disabled}
          />
        ))}
      </View>
    </View>
  );
}
