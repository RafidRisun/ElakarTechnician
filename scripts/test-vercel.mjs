import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import middleware, { config } from "../middleware.ts";

const host = "https://fixture.vercel.app";
const upstream = "https://upstream.example.test";
const token = "a4".repeat(32);
const browser = {
  origin: host,
  cookie: "elakar_session=one; unrelated=omit; elakar_admin_session=two",
  "content-length": "1048576",
  "content-type": "application/octet-stream",
  "x-real-ip": "198.51.100.20",
  "x-elakar-client": "web",
  "x-elakar-edge-token": "forged",
  "x-elakar-client-ip": "127.0.0.1",
};
const request = (path, headers = browser) => middleware(new Request(host + path, { headers }));
process.env.VERCEL_ENV = "production";
process.env.ELAKAR_API_ORIGIN = upstream;
delete process.env.ELAKAR_EDGE_TOKEN;
assert.equal(request("/api/config").status, 503);
process.env.ELAKAR_EDGE_TOKEN = token;
for (const value of [host, "http://api.example.test", upstream + "/path", "https://user@api.example.test"]) {
  process.env.ELAKAR_API_ORIGIN = value;
  assert.equal(request("/api/config").status, 503);
}
process.env.ELAKAR_API_ORIGIN = upstream;
process.env.VERCEL_ENV = "preview";
assert.equal(request("/api/config").status, 503);
process.env.VERCEL_ENV = "production";
// Vercel redirects the iframe's /map.html to /map before matching middleware.
// The VPS still serves the original document and needs the full iframe query.
const mapQuery = "?language=bn&latitude=23.81&longitude=90.41&layout=fullscreen" +
  "&bottomInset=0&parentOrigin=https%3A%2F%2Ffixture.vercel.app";
assert.ok(config.matcher.includes("/map"), "The clean map URL must reach middleware");
assert.equal(
  request("/map" + mapQuery).headers.get("x-middleware-rewrite"),
  upstream + "/map.html" + mapQuery,
);
for (const path of [
  "/api/admin/courses/one/pdf-uploads/abc?offset=1048576",
  "/map.html?language=bn&parentOrigin=https%3A%2F%2Ffixture.vercel.app",
  "/map.js", "/vendor/leaflet/leaflet.js", "/course-assets/figure.png", "/uploads/profile.png",
]) {
  assert.ok(config.matcher.some(pattern => pattern.endsWith("/:path*")
    ? path.startsWith(pattern.split(":")[0]) : pattern === path.split("?")[0]));
  const { headers } = request(path);
  assert.equal(headers.get("x-middleware-rewrite"), upstream + path);
  assert.equal(headers.get("x-middleware-request-x-elakar-client-ip"), browser["x-real-ip"]);
  assert.equal(headers.get("x-middleware-request-x-elakar-edge-token"), token);
  assert.equal(headers.get("x-middleware-request-content-length"), "1048576");
  assert.equal(headers.get("x-middleware-request-origin"), host);
  assert.equal(headers.get("x-middleware-request-cookie"), "elakar_session=one; elakar_admin_session=two");
  assert.equal(headers.has("x-elakar-edge-token"), false);
}
assert.equal(request("/api/me", { ...browser, "x-elakar-client": "native" })
  .headers.has("x-middleware-request-x-elakar-client"), false);
console.log("PASS Vercel API proxy, cookies, uploads, map, origin and preview isolation");

if (process.argv[2]) {
  const dir = process.argv[2];
  const routing = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  for (const path of ["/index", "/admin/index", "/auth/index", "/quiz", "/hire",
    ...routing.rewrites.map(rule => rule.destination)]) {
    assert.match(readFileSync(join(dir, path + ".html"), "utf8"), /<html/i);
  }
  for (const path of readdirSync(dir, { recursive: true })) {
    if (!/\.(?:js|html)$/.test(path)) continue;
    const text = readFileSync(join(dir, path), "utf8");
    for (const value of [token, upstream, "https://wrong.example.test", "ELAKAR_EDGE_TOKEN", "GEMINI_API_KEY"]) {
      assert.equal(text.includes(value), false, "Server setting embedded in " + path);
    }
  }
  console.log("PASS Vercel site contains Expo routes, Studio deep links and no fixture secrets");
}
