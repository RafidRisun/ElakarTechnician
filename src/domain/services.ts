/**
 * Stable service and badge identifiers shared by features and HTTP models.
 * Keeping these types free of images/translations lets infrastructure depend on them without importing presentation code.
 */
// API/database keys are stable even when the visible technician labels change.
export const serviceCategories = [
  "Electrician",
  "Fridge Mechanic",
  "TV Mechanic",
  "AC Mechanic",
] as const;
export type ServiceCategory = (typeof serviceCategories)[number];
export const badgeTypes = ["fundamental", "safety"] as const;
export type BadgeType = (typeof badgeTypes)[number];
