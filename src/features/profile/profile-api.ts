/**
 * Owned profile writes for details/location and phone verification.
 * The shared provider transport supplies the authenticated account; photos are separate.
 */
import type { Point } from "@/domain/location";
import { api } from "@/lib/api";
import type { PrivateDetails } from "@/lib/private-details";
import type { ProviderProfile } from "./profile-model";
import type {
  SmsChallenge,
  SmsProof,
} from "@/features/auth/phone-verification";

type ProfileUpdate = Point & PrivateDetails & { name: string; area: string };
export const saveProfileDetails = (details: ProfileUpdate) =>
  api<ProviderProfile>("/me", { method: "PUT", body: details });
export const sendProfileCode = () =>
  api<SmsChallenge>("/me/phone-verification/send", {
    method: "POST",
    body: {},
    timeoutMs: 45_000,
  });
export const confirmProfileCode = (proof: SmsProof) =>
  api<ProviderProfile>("/me/phone-verification/confirm", {
    method: "POST",
    body: proof,
  });
export const verifyProviderDemo = () =>
  api<ProviderProfile>("/me/verify-demo", {
    method: "POST",
    body: { confirmSimulation: true },
  });
