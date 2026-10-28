/**
 * Shared signup/profile photo picker and uploader. Selection returns a local
 * preview plus validated base64; the owning workflow decides when to send /me/photo.
 */
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/http/api-error";
import { ProviderProfile } from "@/features/profile/profile-model";

export type ProfilePhoto = { uri: string; base64: string };
export async function pickProfilePhoto(): Promise<ProfilePhoto | null> {
  // Web's picker must open directly from the press, without a permission await.
  if (Platform.OS !== "web") {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new ApiError("photo_permission");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    base64: true,
    quality: 0.75,
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const data = asset?.base64;
  // Estimate decoded bytes rather than base64 character count, then check
  // JPEG/PNG signatures before retaining a payload the upload endpoint can accept.
  const bytes = data
    ? (data.length * 3) / 4 -
      (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0)
    : 0;
  if (
    !data ||
    bytes > 3 * 1024 * 1024 ||
    (!data.startsWith("/9j/") && !data.startsWith("iVBORw0KGgo"))
  ) {
    throw new ApiError("invalid_photo");
  }
  return { uri: asset.uri, base64: data };
}
export function uploadProfilePhoto(photo: ProfilePhoto) {
  return api<ProviderProfile>("/me/photo", {
    method: "POST",
    body: { base64: photo.base64 },
  });
}
