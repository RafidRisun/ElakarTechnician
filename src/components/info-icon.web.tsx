/** Browser-only React Icons imports keep DOM SVG elements out of native bundles. */
import {
  FiBriefcase,
  FiCalendar,
  FiCamera,
  FiFlag,
  FiHome,
  FiLock,
  FiMapPin,
  FiPhone,
  FiSearch,
  FiShield,
  FiTool,
  FiUser,
  FiUsers,
} from "react-icons/fi";
import { View } from "react-native";
import type { InfoIconName, InfoIconProps } from "./info-icon.types";

const icons = {
  name: FiUser,
  phone: FiPhone,
  password: FiLock,
  confirmPassword: FiShield,
  presentAddress: FiMapPin,
  permanentAddress: FiHome,
  workshop: FiBriefcase,
  gender: FiUsers,
  birthDate: FiCalendar,
  service: FiTool,
  area: FiFlag,
  search: FiSearch,
  photo: FiCamera,
} satisfies Record<InfoIconName, typeof FiUser>;

export default function InfoIcon({
  name,
  size = 18,
  color = "#192F3D",
}: InfoIconProps) {
  const Icon = icons[name];
  return (
    <View
      testID={`info-icon-${name}`}
      accessible={false}
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <Icon size={size} color={color} aria-hidden="true" focusable="false" />
    </View>
  );
}
