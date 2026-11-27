// Run through test-badge-review.py --browser with a current web app at ELAKAR_WEB_URL.
// All API reads/writes are redirected to that script's disposable database.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const {
  ELAKAR_REVIEW_API: api,
  ELAKAR_REVIEW_TOKEN: token,
  ELAKAR_REVIEW_OTHER_TOKEN: otherToken,
  ELAKAR_REVIEW_PROVIDER: owner,
  ELAKAR_REVIEW_REFERENCE: reference,
} = process.env;
const web = process.env.ELAKAR_WEB_URL || "http://localhost:8082";

async function run() {
  assert.ok(api && token && otherToken && owner && reference, "Use the disposable Python fixture");
  const browser = await chromium.launch({ channel: process.env.ELAKAR_BROWSER_CHANNEL || "chrome" });
  try {
    const page = await browser.newPage({viewport: { width: 1280, height: 900 }});
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/**", async route => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = {
        "access-control-allow-origin": new URL(web).origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "content-type,x-elakar-client",
        "access-control-allow-methods": "GET,OPTIONS,PUT",
      };
      if (request.method() === "OPTIONS") return route.fulfill({status: 204, headers});
      const response = await page.request.fetch(api + url.pathname.slice(4) + url.search, {
        method: request.method(), data: request.postData() || undefined,
        headers: {"content-type": "application/json", origin: "http://localhost:8082", "x-elakar-client": "web",
          cookie: url.pathname.startsWith("/api/admin/") ? "elakar_admin_session=" + token : ""},
      });
      await route.fulfill({status: response.status(), headers: {...headers, "content-type": "application/json"}, body: await response.body()});
    });
    const button = name => page.getByRole("button", {name, exact: true});
    await page.goto(web + "/admin");
    await button("টেকনিশিয়ান ও ব্যাজ").click();
    await page.getByText("ইনভয়েস তৈরি হয়নি", {exact: true}).waitFor();
    await page.getByTestId("admin-language").click();
    await page.getByLabel(/Provider phone or .*invoice reference/).fill(reference);
    await button("Search").click();
    await page.getByText("No invoice issued", {exact: true}).waitFor({state: "hidden"});
    await button("Review badges").click();
    await page.getByText("Invoice " + reference, {exact: true}).waitFor();
    await page.getByText("bKash recipient · 01671048227", {exact: true}).first().waitFor();
    await page.getByText("Qualified on an earlier revision on", {exact: false}).waitFor();
    const updatePath = api + "/admin/providers/" + owner + "/badges/safety";
    // A second admin enables and disables after the page read. Confirm that the stale
    // browser action cannot overwrite that review and can recover with a fresh version.
    for (const [enabled, version] of [[true, 2], [false, 3]]) {
      const result = await page.request.put(updatePath, {
        headers: {Authorization: "Bearer " + otherToken, "X-Elakar-Client": "native"},
        data: {reference, enabled, version},
      });
      assert.equal(result.status(), 200);
    }
    await page.getByTestId("review-safety-change").click();
    await page.getByText("Another administrator changed this badge.", {exact: false}).waitFor();
    await button("Refresh").click();
    await page.getByTestId("review-safety-change").click();
    await page.getByTestId("review-safety-change").getByText("Disable badge").waitFor();
    await page.getByTestId("admin-language").click();
    await page.getByText("ইনভয়েস " + reference, {exact: true}).waitFor();
    await page.getByText("আগের ভার্সনে পাস করেছেন", {exact: false}).waitFor();
    await page.getByTestId("review-safety-change").click();
    await page.getByTestId("review-safety-change").getByText("ব্যাজ চালু করুন").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS Bengali and English provider list, invoice search/review, stale-write recovery and badge controls");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
