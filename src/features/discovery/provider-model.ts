/**
 * Explicit public discovery contracts: contact details, approximate area and
 * earned badges only. Private addresses and exact provider coordinates are absent.
 */
import type { BadgeType, ServiceCategory } from "@/domain/services";

export type PublicProvider = {
  id: string;
  name: string;
  phone: string;
  service: ServiceCategory;
  area: string;
  photoUrl: string | null;
  badges: BadgeType[];
};

export type ProviderResults = {
  items: PublicProvider[];
  hasMore: boolean;
  page: number;
  radiusMeters: number;
};
