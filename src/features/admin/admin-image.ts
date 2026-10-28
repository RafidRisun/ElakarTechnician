/**
 * Native fallback for the web-focused Course Studio image chooser. Expo resolves
 * admin-image.web.ts in browser bundles; native bundles do not need DOM file/canvas APIs.
 */
export async function chooseAdminImage(): Promise<string | null> {
  return null;
}
