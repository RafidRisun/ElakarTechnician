import { ipAddress, rewrite } from "@vercel/functions";

// Only the API, its uploaded media and the Leaflet frame use the VPS.
// Pages, Studio and Expo bundles are served directly by Vercel.
export const config = {
  matcher: [
    "/api/:path*",
    "/uploads/:path*",
    "/course-assets/:path*",
    "/vendor/:path*",
    "/map",
    "/map.html",
    "/map.js",
  ],
};

function upstream(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    if (url.protocol === "https:" && url.origin === value) return url;
  } catch {
    // Report a deployment configuration failure without leaking settings.
  }
}

export default function middleware(request: Request) {
  const source = new URL(request.url);
  const target = upstream(process.env.ELAKAR_API_ORIGIN);
  const token = process.env.ELAKAR_EDGE_TOKEN;
  const address = ipAddress(request);
  if (
    !target ||
    source.origin === target.origin ||
    !token ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    !address ||
    process.env.VERCEL_ENV === "preview"
  ) {
    return new Response("Web service unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // Assign the path on a fixed origin. Never resolve an incoming URL as a
  // destination. Retain the query string, including resumable upload offsets.
  // Vercel clean URLs redirect /map.html to /map. The VPS serves the HTML file.
  target.pathname = source.pathname === "/map" ? "/map.html" : source.pathname;
  target.search = source.search;
  const headers = new Headers();
  for (const key of [
    "accept", "content-type", "content-length", "origin", "range",
    "if-none-match", "if-modified-since",
  ]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  const sessions = request.headers.get("cookie")?.split(/;\s*/)
    .filter((cookie) => /^elakar_(?:admin_)?session=/.test(cookie));
  if (sessions?.length) headers.set("cookie", sessions.join("; "));
  if (request.headers.get("x-elakar-client") === "web")
    headers.set("x-elakar-client", "web");
  headers.set("x-elakar-edge-token", token);
  headers.set("x-elakar-client-ip", address);
  return rewrite(target, { request: { headers } });
}
