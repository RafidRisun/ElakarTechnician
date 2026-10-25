export type Gender = "male" | "female" | "other";
export type PrivateDetails = {
  presentAddress: string;
  permanentAddress: string;
  workshopAddress: string | null;
  gender: Gender;
  dateOfBirth: string;
};
export type PrivateDetailsDraft = {
  presentAddress: string;
  permanentAddress: string;
  workshopAddress: string;
  gender: Gender | "";
  dateOfBirth: string;
};
export const emptyPrivateDetails: PrivateDetailsDraft = {
  presentAddress: "",
  permanentAddress: "",
  workshopAddress: "",
  gender: "",
  dateOfBirth: "",
};
export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
export function isoBirthDate(value: string, today = utcToday()): string | null {
  const digits = value
    .trim()
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(digits);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(iso + "T00:00:00Z");
  if (
    Number(year) < 1 ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== iso ||
    iso > today
  )
    return null;
  return iso;
}
export function pickerDateFromDraft(value: string): Date | null {
  const iso = isoBirthDate(value);
  if (!iso) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(0);
  // Numeric Date constructors reinterpret years 0–99; setFullYear preserves them.
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}
export function pickerDateToDraft(date: Date): string {
  // A picker returns a local calendar day, not an ISO/UTC timestamp.
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getFullYear()).padStart(4, "0")}`;
}
export function pickerDateToIso(date: Date): string {
  return pickerDateToDraft(date).split("/").reverse().join("-");
}
export function privateDetailsError(draft: PrivateDetailsDraft): string | null {
  for (const [key, value] of [
    ["present_address", draft.presentAddress],
    ["permanent_address", draft.permanentAddress],
    ["workshop_address", draft.workshopAddress],
  ] as const) {
    const length = value.trim().length;
    if (
      (key !== "workshop_address" || length > 0) &&
      (length < 2 || length > 500)
    )
      return `invalid_${key}`;
  }
  if (!["male", "female", "other"].includes(draft.gender))
    return "invalid_gender";
  if (!isoBirthDate(draft.dateOfBirth)) return "invalid_date_of_birth";
  return null;
}
export function normalizePrivateDetails(
  draft: PrivateDetailsDraft,
): PrivateDetails {
  return {
    presentAddress: draft.presentAddress.trim(),
    permanentAddress: draft.permanentAddress.trim(),
    workshopAddress: draft.workshopAddress.trim() || null,
    gender: draft.gender as Gender,
    dateOfBirth: isoBirthDate(draft.dateOfBirth)!,
  };
}
export function privateDetailsDraft(
  profile: Partial<Record<keyof PrivateDetails, string | null>>,
): PrivateDetailsDraft {
  const date = profile.dateOfBirth?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return {
    presentAddress: profile.presentAddress ?? "",
    permanentAddress: profile.permanentAddress ?? "",
    workshopAddress: profile.workshopAddress ?? "",
    gender: ["male", "female", "other"].includes(profile.gender ?? "")
      ? (profile.gender as Gender)
      : "",
    dateOfBirth: date ? `${date[3]}/${date[2]}/${date[1]}` : "",
  };
}
