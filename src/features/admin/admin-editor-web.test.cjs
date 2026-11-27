// Use ELAKAR_ADMIN_TEST_ORIGIN for an already-running web app, or ELAKAR_ADMIN_TEST_EXPORT for an export.
// HTTP doubles isolate these browser failure-state checks from accounts and database data.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const output = path.resolve(
  process.env.ELAKAR_ADMIN_TEST_EXPORT || ".local/course-admin/frontend-export",
);
const configuredOrigin = process.env.ELAKAR_ADMIN_TEST_ORIGIN;
const course = {
  schemaVersion: 2,
  id: "admin-regression",
  badge: "fundamental",
  service: "Electrician",
  title: "Electrical essentials",
  titleBn: "বিদ্যুতের শিক্ষা",
  lessons: [
    {
      id: "safe-work",
      title: "Work safely",
      titleBn: "নিরাপদে কাজ",
      blocks: [
        { type: "paragraph", text: "Safe work.", textBn: "নিরাপদ কাজ।" },
      ],
    },
  ],
  quizzes: [
    {
      id: "safe-quiz",
      title: "Safety check",
      titleBn: "নিরাপত্তার পরীক্ষা",
      lessonIds: ["safe-work"],
      questions: Array.from({ length: 5 }, () => ({
        questionText: "Ready?",
        questionBn: "প্রস্তুত?",
        options: ["Yes", "No", "Wait", "Stop"],
        optionsBn: ["হ্যাঁ", "না", "অপেক্ষা", "থামুন"],
        answer: 0,
      })),
    },
  ],
};
const user = {
  id: "fixture-admin",
  username: "editor",
  mustChangePassword: false,
};
const detail = { course, version: 4, publishedRevision: null, dirty: true };
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname,
  );
  const candidates = [
    path.join(output, pathname),
    path.join(output, pathname + ".html"),
    path.join(output, pathname, "index.html"),
    ...(pathname.startsWith("/admin/courses/")
      ? [path.join(output, "admin/courses/[id].html")]
      : []),
    path.join(output, "index.html"),
  ];
  const file = candidates.find(
    (candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile(),
  );
  if (!file) {
    response.writeHead(404);
    response.end();
    return;
  }
  const extension = path.extname(file);
  response.setHeader(
    "Content-Type",
    {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".ttf": "font/ttf",
      ".png": "image/png",
    }[extension] || "application/octet-stream",
  );
  response.end(fs.readFileSync(file));
});
// Exercise wrong-password and expired-session responses separately. Only
// expiry offers reauthentication, and neither recovery path silently retries the password write.
async function passwordRecovery(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(6000);
  let passwordMode = "wrong";
  let passwordWrites = 0;
  let passwordChanged = false;
  await page.route("**/api/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/admin/session" || pathname === "/api/admin/login")
      return route.fulfill({
        json: { ...user, mustChangePassword: !passwordChanged },
      });
    if (pathname === "/api/admin/password") {
      passwordWrites++;
      if (passwordMode === "success") passwordChanged = true;
      return passwordMode === "success"
        ? route.fulfill({ json: user })
        : route.fulfill({
            status: 401,
            json: {
              code:
                passwordMode === "wrong"
                  ? "invalid_credentials"
                  : "admin_session_expired",
            },
          });
    }
    if (pathname === "/api/admin/courses") return route.fulfill({ json: [] });
    return route.fulfill({ status: 401, json: { code: "session_expired" } });
  });
  try {
    await page.goto(origin + "/admin/password");
    await page.getByTestId("admin-current-password").waitFor();
    await page.getByTestId("admin-language").click();
    await page
      .getByTestId("admin-current-password")
      .fill("Current-fixture-password!");
    await page.getByTestId("admin-new-password").fill("New-fixture-password!");
    await page
      .getByTestId("admin-confirm-password")
      .fill("New-fixture-password!");
    await page.getByTestId("admin-change-password").click();
    await page
      .getByText(
        "Check your current password. The new password must be 10–128 characters.",
        { exact: true },
      )
      .waitFor();
    assert.equal(
      await page.getByTestId("admin-login").count(),
      0,
      "wrong current password is not an expired session",
    );
    passwordMode = "expired";
    await page.getByTestId("admin-change-password").click();
    await page.getByTestId("admin-login").waitFor();
    assert.equal(
      await page.getByTestId("admin-current-password").inputValue(),
      "Current-fixture-password!",
    );
    assert.equal(
      await page.getByTestId("admin-new-password").inputValue(),
      "New-fixture-password!",
    );
    assert.equal(
      await page.getByTestId("admin-confirm-password").inputValue(),
      "New-fixture-password!",
    );
    await page.getByTestId("admin-username").fill("editor");
    await page.getByTestId("admin-password").fill("Current-fixture-password!");
    await page.getByTestId("admin-login-submit").click();
    await page.getByTestId("admin-login").waitFor({ state: "hidden" });
    assert.equal(
      await page.getByTestId("admin-new-password").inputValue(),
      "New-fixture-password!",
    );
    assert.equal(
      passwordWrites,
      2,
      "reauthentication does not silently resubmit the password change",
    );
    passwordMode = "success";
    await page.getByTestId("admin-change-password").click();
    await page.waitForURL(origin + "/admin");
    await page.getByTestId("admin-create-course").waitFor();
    console.log(
      "PASS mandatory-password expiry reauthenticates inline without losing or silently submitting fields; credential errors stay distinct",
    );
  } finally {
    await page.close();
  }
}
// Treat logout401 as known expiry rather than a recoverable failed logout;
// the local administrator session and authenticated navigation must disappear.
async function expiredLogout(browser, origin) {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  let expired = false;
  await page.route("**/api/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/admin/session")
      return route.fulfill({
        status: expired ? 401 : 200,
        json: expired ? { code: "admin_session_expired" } : user,
      });
    if (pathname === "/api/admin/logout") {
      expired = true;
      return route.fulfill({
        status: 401,
        json: { code: "admin_session_expired" },
      });
    }
    if (pathname === "/api/admin/courses") return route.fulfill({ json: [] });
    return route.fulfill({ status: 401, json: { code: "session_expired" } });
  });
  try {
    await page.goto(origin + "/admin");
    await page.getByTestId("admin-create-course").waitFor();
    await page.getByTestId("admin-language").click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByTestId("admin-login").waitFor();
    assert.match(page.url(), /\/admin\/login$/);
    assert.equal(
      await page.getByRole("button", { name: "Sign out", exact: true }).count(),
      0,
    );
    console.log(
      "PASS logout401 clears an already-expired administrator session",
    );
  } finally {
    await page.close();
  }
}
// Refresh the server snapshot while a form is dirty, then force a save conflict.
// The draft keeps both its text and original version until explicit discard/reload.
async function dirtyDraftRefresh(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(6000);
  let reads = 0;
  let submittedVersion;
  let refreshed;
  const nextRead = new Promise((resolve) => {
    refreshed = resolve;
  });
  await page.route("**/api/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/api/admin/session") return route.fulfill({ json: user });
    if (pathname === "/api/admin/courses/admin-regression") {
      if (route.request().method() === "PUT") {
        submittedVersion = route.request().postDataJSON().version;
        return route.fulfill({ status: 409, json: { code: "edit_conflict" } });
      }
      reads++;
      const response =
        reads === 1
          ? detail
          : {
              ...detail,
              course: { ...course, title: "Latest saved course" },
              version: 5,
            };
      if (reads > 1) refreshed();
      return route.fulfill({ json: response });
    }
    return route.fulfill({ status: 401, json: { code: "session_expired" } });
  });
  try {
    await page.goto(origin + "/admin/courses/admin-regression");
    await page.getByTestId("admin-tab-details").click();
    await page.getByTestId("admin-language").click();
    const title = page.getByLabel("Course title · English", { exact: true });
    await title.fill("My unsaved course");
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
    await Promise.race([
      nextRead,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("background course refresh did not run")),
          6000,
        ),
      ),
    ]);
    assert.equal(await title.inputValue(), "My unsaved course");
    await page.getByTestId("admin-save-draft").click();
    await page.getByTestId("admin-reload-course").waitFor();
    assert.equal(
      submittedVersion,
      4,
      "background reads cannot silently advance the dirty draft concurrency version",
    );
    assert.equal(await title.inputValue(), "My unsaved course");
    await page.getByTestId("admin-reload-course").click();
    await page
      .getByRole("button", { name: "Discard and reload", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        document.querySelector('input[aria-label="Course title · English"]')
          ?.value === "Latest saved course",
    );
    assert.equal(await title.inputValue(), "Latest saved course");
    console.log(
      "PASS background refresh preserves dirty content/version; conflict reload explicitly adopts the saved snapshot",
    );
  } finally {
    await page.close();
  }
}
// The initial fixture covers inline course-load recovery, bilingual validation
// locations and re-arming the leave guard after a failed logout. Additional scenarios use fresh pages.
async function run() {
  if (!configuredOrigin)
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.ELAKAR_BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let reauthenticated = false;
    await page.route("**/api/**", (route) => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === "/api/admin/session")
        return route.fulfill({ json: user });
      if (pathname === "/api/admin/login") {
        reauthenticated = true;
        return route.fulfill({ json: user });
      }
      if (pathname === "/api/admin/courses/admin-regression")
        return route.fulfill({
          status: reauthenticated ? 200 : 401,
          json: reauthenticated ? detail : { code: "admin_session_expired" },
        });
      if (pathname === "/api/admin/courses/admin-regression/publish")
        return route.fulfill({
          status: 400,
          json: {
            code: "invalid_course",
            issues: [
              {
                path: "quizzes[0].questions[2].optionsBn[1]",
                message: "Enter text in this field.",
                messageBn: "এই ঘরে লেখা দিন।",
              },
            ],
          },
        });
      if (pathname === "/api/admin/logout")
        return route.fulfill({
          status: 503,
          json: { code: "service_unavailable" },
        });
      return route.fulfill({ status: 401, json: { code: "session_expired" } });
    });
    const origin =
      configuredOrigin || "http://127.0.0.1:" + server.address().port;
    await page.goto(origin + "/admin/courses/admin-regression");
    await page.getByTestId("admin-login").waitFor();
    await page.getByTestId("admin-language").click();
    await page.getByTestId("admin-username").fill("editor");
    await page.getByTestId("admin-password").fill("Fixture-only-password!");
    await page.getByTestId("admin-login-submit").click();
    await page.getByTestId("admin-add-lesson").waitFor();
    assert.match(page.url(), /\/admin\/courses\/admin-regression$/);
    console.log(
      "PASS initial course GET401 can reauthenticate inline and reload the requested course",
    );
    await page.getByTestId("admin-publish").click();
    await page
      .getByText(
        "Quiz group 1 — Safety check · Question 3 · Option 2 · Bengali",
        { exact: true },
      )
      .waitFor();
    await page.getByTestId("admin-language").click();
    await page
      .getByText(
        "কুইজ গ্রুপ ১ — নিরাপত্তার পরীক্ষা · প্রশ্ন ৩ · উত্তর ২ · বাংলা",
        { exact: true },
      )
      .waitFor();
    console.log(
      "PASS publication issues identify the exact bilingual quiz question and option",
    );
    await page.getByTestId("admin-language").click();
    await page.getByTestId("admin-tab-details").click();
    await page
      .getByLabel("Course title · English", { exact: true })
      .fill("Unsaved before failed logout");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("button", { name: "Discard and leave", exact: true })
      .click();
    await page.getByLabel("Course title · English", { exact: true }).waitFor();
    await page
      .getByText(
        "Something went wrong. Your changes are still here. Please try again.",
        { exact: true },
      )
      .first()
      .waitFor();
    assert.equal(
      await page
        .getByLabel("Course title · English", { exact: true })
        .inputValue(),
      "Electrical essentials",
    );
    await page
      .getByLabel("Course title · English", { exact: true })
      .fill("New edit after failed logout");
    await page
      .getByRole("button", { name: "Back to courses", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Keep editing", exact: true })
      .click();
    assert.equal(
      await page
        .getByLabel("Course title · English", { exact: true })
        .inputValue(),
      "New edit after failed logout",
    );
    assert.match(page.url(), /\/admin\/courses\/admin-regression$/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS failed logout discards only confirmed edits; a new edit enables the leave guard again",
    );
    const failures = [];
    for (const regression of [
      passwordRecovery,
      expiredLogout,
      dirtyDraftRefresh,
    ]) {
      try {
        await regression(browser, origin);
      } catch (error) {
        console.error("FAIL " + regression.name + ": " + error.message);
        failures.push(error);
      }
    }
    if (failures.length) throw failures[0];
  } finally {
    await browser.close();
    if (!configuredOrigin)
      await new Promise((resolve) => server.close(resolve));
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
