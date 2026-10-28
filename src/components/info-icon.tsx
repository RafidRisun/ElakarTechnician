/** Native icon renderer. Dynamic Feather fonts work in Expo Go through expo-font. */
import { Feather } from "@react-native-vector-icons/feather";
import { View } from "react-native";
import { infoIconNames, type InfoIconProps } from "./info-icon.types";

export default function InfoIcon({
  name,
  size = 18,
  color = "#192F3D",
}: InfoIconProps) {
  return (
    <View
      testID={`info-icon-${name}`}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <Feather
        name={infoIconNames[name]}
        size={size}
        color={color}
        accessible={false}
      />
    </View>
  );
}
