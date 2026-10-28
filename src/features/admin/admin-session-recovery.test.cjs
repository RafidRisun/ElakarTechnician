/**
 * Browser regression with mocked API responses for background administrator
 * expiry, same-owner draft recovery, different-owner reset and rejection of a late save.
 */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const origin = process.env.ELAKAR_ADMIN_TEST_ORIGIN || "http://127.0.0.1:8082";
const originalUser = {
  id: "editor-one",
  username: "editor",
  mustChangePassword: false,
};
const otherUser = {
  id: "editor-two",
  username: "other",
  mustChangePassword: false,
};
const course = {
  schemaVersion: 2,
  id: "recovery",
  badge: "safety",
  service: "all",
  title: "Confirmed course",
  titleBn: "সংরক্ষিত কোর্স",
  lessons: [],
  quizzes: [],
};
const detail = { course, version: 4, publishedRevision: null, dirty: true };

// Drive the same browser visibility boundary used by Query focus handling so
// expiry is discovered as a background read, not only by pressing Save.
async function refocus(page) {
  await page.evaluate(() => {
    let visibility = "hidden";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    window.dispatchEvent(new Event("visibilitychange"));
    visibility = "visible";
    window.dispatchEvent(new Event("visibilitychange"));
  });
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.ELAKAR_BROWSER_CHANNEL || "chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(6000);
  let expired = false;
  let currentUser = originalUser;
  let nextUser = originalUser;
  let pendingSave;
  let onSaveStarted;
  const saveStarted = new Promise((resolve) => {
    onSaveStarted = resolve;
  });
  let writes = 0;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/admin/session")
      return route.fulfill({
        status: expired ? 401 : 200,
        json: expired ? { code: "admin_session_expired" } : currentUser,
      });
    if (pathname === "/api/admin/login") {
      expired = false;
      currentUser = nextUser;
      return route.fulfill({ json: currentUser });
    }
    if (pathname === "/api/admin/courses/recovery") {
      if (route.request().method() === "PUT") {
        writes++;
        pendingSave = route;
        onSaveStarted();
        return;
      }
      return route.fulfill({
        status: expired ? 401 : 200,
        json: expired ? { code: "admin_session_expired" } : detail,
      });
    }
    return route.fulfill({ status: 401, json: { code: "session_expired" } });
  });
  const login = async () => {
    await page.getByTestId("admin-username").fill(nextUser.username);
    await page.getByTestId("admin-password").fill("Fixture-only-password!");
    await page.getByTestId("admin-login-submit").click();
    await page.getByTestId("admin-login").waitFor({ state: "hidden" });
  };
  try {
    await page.goto(origin + "/admin/courses/recovery");
    await page.getByTestId("admin-tab-details").click();
    await page.getByTestId("admin-language").click();
    const title = page.getByLabel("Course title · English", { exact: true });
    await title.fill("Private unsaved draft");
    expired = true;
    await refocus(page);
    await page.getByTestId("admin-login").waitFor();
    assert.match(
      page.url(),
      /\/admin\/courses\/recovery$/,
      "background expiry must keep the course route and local draft mounted",
    );
    assert.equal(
      await title.isVisible(),
      false,
      "expired private course content is hidden behind reauthentication",
    );
    assert.equal(await page.getByTestId("admin-save-draft").isVisible(), false);
    assert.equal(writes, 0, "expiration never automatically submits the draft");
    await login();
    assert.equal(
      await title.inputValue(),
      "Private unsaved draft",
      "the same administrator resumes their local edit",
    );

    // A save already in flight loses authority when session expiry advances generation.
    await page.getByTestId("admin-save-draft").click();
    await saveStarted;
    assert.equal(writes, 1);
    expired = true;
    await refocus(page);
    await page.getByTestId("admin-login").waitFor();
    await pendingSave.fulfill({
      json: {
        ...detail,
        course: { ...course, title: "Late save result" },
        version: 5,
      },
    });
    await login();
    assert.equal(
      await title.inputValue(),
      "Private unsaved draft",
      "a late old-generation save cannot replace the protected working copy",
    );
    await page.getByText("Unsaved changes", { exact: false }).waitFor();

    // Repeat recovery with another administrator: mounted state may survive, but
    // private unsaved content from the previous owner must not become their working draft.
    expired = true;
    await refocus(page);
    await page.getByTestId("admin-login").waitFor();
    nextUser = otherUser;
    await login();
    assert.equal(
      await title.inputValue(),
      "Confirmed course",
      "a different administrator receives the authoritative snapshot without another author's local draft",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS background admin expiry hides private content, preserves same-owner drafts, discards other-owner drafts and rejects late saves",
    );
  } catch (error) {
    console.error(
      "Recovery fixture failure at " +
        page.url() +
        ": " +
        (await page.locator("body").innerText()).slice(-1800),
    );
    throw error;
  } finally {
    await page.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
