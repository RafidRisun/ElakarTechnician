/**
 * Cache address definitions, not server authorization rules.
 * Public searches include the exact location; private keys separate admin/provider sessions and include generation/account identity so their data is not mixed.
 */
import type { Point } from "@/domain/location";
import type { ServiceCategory } from "@/domain/services";

export const queryKeys = {
  // Session identity is initially unknown, so its query uses the generation only.
  providerSession: (generation: number) =>
    ["provider", generation, "session"] as const,
  provider: (generation: number, providerId: string) =>
    ["provider", generation, providerId] as const,
  adminSession: (generation: number) =>
    ["admin", generation, "session"] as const,
  admin: (generation: number, adminId: string) =>
    ["admin", generation, adminId] as const,
  providers: (service: ServiceCategory, point: Point) =>
    ["public", "providers", service, point.latitude, point.longitude] as const,
};
