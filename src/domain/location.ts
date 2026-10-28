/**
 * A geographic point as used by the frontend/API contract. Named latitude/longitude fields avoid confusing the coordinate order used by map and database libraries.
 */
export type Point = { latitude: number; longitude: number };
