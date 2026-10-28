/* global __dirname */
/**
 * Transport contract checks with a fake fetch: administrator cookies stay separate
 * from provider bearer credentials, validation issues survive, and cancellation stays distinct.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "../../..");
const load = require(
  path.join(root, "scripts/test-support/load-typescript.cjs"),
)(root, { "@/lib/api": { API_URL: "https://fixture.invalid" } });
const { AdminApiError, getAdminCourse, uploadAdminImage } = load(
  "src/features/admin/admin-api.ts",
);

async function main() {
  const originalFetch = global.fetch;
  try {
    const issues = [
      { path: "titleBn", message: "Required", messageBn: "প্রয়োজন" },
    ];
    let calls = 0;
    // Assert request realm/encoding and issue preservation at the shared HTTP
    // boundary without logging in or contacting a real service.
    global.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://fixture.invalid/api/admin/courses/a%2Fb");
      assert.equal(options.credentials, "include");
      assert.equal(options.headers["X-Elakar-Client"], "web");
      assert.equal(
        options.headers.Authorization,
        undefined,
        "admin requests never borrow provider bearer credentials",
      );
      return new Response(JSON.stringify({ code: "invalid_course", issues }), {
        status: 400,
      });
    };
    await assert.rejects(
      getAdminCourse("a/b"),
      (error) =>
        error instanceof AdminApiError &&
        error.code === "invalid_course" &&
        error.issues[0].messageBn === "প্রয়োজন",
    );
    assert.equal(
      calls,
      1,
      "a failed write/read transport does not retry itself",
    );

    global.fetch = async () => {
      throw new TypeError("offline");
    };
    await assert.rejects(
      uploadAdminImage("private-image"),
      (error) =>
        error instanceof AdminApiError && error.code === "network_error",
    );
    // An explicit abort is control flow, not an offline failure. Consumers need
    // that distinction to avoid showing errors for screens the user already left.
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      getAdminCourse("course", controller.signal),
      (error) =>
        error.name === "AbortError" && !(error instanceof AdminApiError),
      "caller cancellation stays distinct from network failure",
    );
    console.log(
      "PASS admin transport realm credentials, encoded IDs, bilingual issues and cancellation",
    );
  } finally {
    global.fetch = originalFetch;
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
