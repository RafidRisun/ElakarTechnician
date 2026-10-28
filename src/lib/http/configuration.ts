/**
 * Validate the API base address before requests are built. A bad environment value should produce one clear setup error rather than unrelated network failures on every screen.
 */
export function validateApiUrl(value: string): void {
  try {
    const url = new URL(value);
    // A reverse-proxy path is allowed. Embedded credentials, query strings or
    // fragments would be unsafe/ambiguous when feature paths are appended.
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error();
  } catch {
    throw new Error(
      "Set EXPO_PUBLIC_API_URL to an absolute HTTP(S) URL without credentials, query or fragment.",
    );
  }
}
