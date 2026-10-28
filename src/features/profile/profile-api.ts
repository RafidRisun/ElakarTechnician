/**
 * Owned profile writes for details/location and explicitly simulated verification.
 * The shared provider transport supplies the authenticated account; photos are separate.
 */
import type { Point } from "@/domain/location";
import { api } from "@/lib/api";
import type { PrivateDetails } from "@/lib/private-details";
import type { ProviderProfile } from "./profile-model";

type ProfileUpdate = Point & PrivateDetails & { name: string; area: string };
export const saveProfileDetails = (details: ProfileUpdate) =>
  api<ProviderProfile>("/me", { method: "PUT", body: details });
export const verifyProviderDemo = () =>
  api<ProviderProfile>("/me/verify-demo", {
    method: "POST",
    body: { confirmSimulation: true },
  });
