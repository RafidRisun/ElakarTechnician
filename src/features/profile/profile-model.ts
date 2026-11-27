/**
 * Private /me response shape shared by authentication, profile and badge writes.
 * It includes exact coordinates and personal details; discovery uses a smaller public type.
 */
import type { BadgeType, ServiceCategory } from "@/domain/services";
import type { Point } from "@/domain/location";
import type { PrivateDetails } from "@/lib/private-details";
import type { VerificationMode } from "@/features/auth/phone-verification";

export type ProviderProfile = Point & {
  id: string;
  name: string;
  phone: string;
  service: ServiceCategory;
  area: string;
  presentAddress: string | null;
  permanentAddress: string | null;
  workshopAddress: string | null;
  gender: PrivateDetails["gender"] | null;
  dateOfBirth: string | null;
  photoUrl: string | null;
  demoVerified: boolean;
  phoneVerified: boolean;
  verificationMode: VerificationMode;
  badges: BadgeType[];
};
