/**
 * Provider-account HTTP contracts used by the session context. Registration includes
 * private details and a searchable pin; profile photos use a separate later request.
 */
import type { Point } from "@/domain/location";
import type { ServiceCategory } from "@/domain/services";
import type { ProviderProfile } from "@/features/profile/profile-model";
import { api } from "@/lib/api";
import type { PrivateDetails } from "@/lib/private-details";
import type { SmsChallenge, SmsProof } from "./phone-verification";

export type Registration = Point &
  PrivateDetails &
  Partial<SmsProof> & {
    name: string;
    phone: string;
    password: string;
    service: ServiceCategory;
    area: string;
  };
// Native login responses can carry an opaque token; web authentication uses
// the HttpOnly cookie, so the same contract permits a null token.
export type AuthenticationResult = {
  token: string | null;
  profile: ProviderProfile;
};
export const getCurrentProvider = (signal?: AbortSignal) =>
  api<ProviderProfile>("/me", { signal });
export const sendSignupCode = (phone: string) =>
  // The gateway can take 30 seconds before returning an unknown delivery result.
  api<SmsChallenge>("/auth/phone-verification/send", {
    method: "POST",
    body: { phone },
    timeoutMs: 45_000,
  });
export const sendPasswordResetCode = (phone: string) =>
  api<SmsChallenge>("/auth/password-reset/send", {
    method: "POST",
    body: { phone },
    timeoutMs: 45_000,
  });
export const confirmPasswordReset = (
  details: SmsProof & {
    phone: string;
    newPassword: string;
  },
) =>
  api<void>("/auth/password-reset/confirm", {
    method: "POST",
    body: details,
  });
export const registerProvider = (details: Registration) =>
  api<AuthenticationResult>("/auth/register", {
    method: "POST",
    body: details,
  });
export const signInProvider = (phone: string, password: string) =>
  api<AuthenticationResult>("/auth/login", {
    method: "POST",
    body: { phone, password },
  });
export const signOutProvider = () =>
  api<void>("/auth/logout", { method: "POST" });
