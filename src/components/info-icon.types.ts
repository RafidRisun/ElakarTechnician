/** Semantic field names shared by browser SVGs and the matching native Feather font. */
export const infoIconNames = {
  name: "user",
  phone: "phone",
  password: "lock",
  confirmPassword: "shield",
  presentAddress: "map-pin",
  permanentAddress: "home",
  workshop: "briefcase",
  gender: "users",
  birthDate: "calendar",
  service: "tool",
  area: "flag",
  search: "search",
  photo: "camera",
} as const;

export type InfoIconName = keyof typeof infoIconNames;
export type InfoIconProps = {
  name: InfoIconName;
  size?: number;
  color?: string;
};
