const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function main() {
  const web = process.env.ELAKAR_AI_WEB;
  const api = process.env.ELAKAR_AI_API;
  const browser = await chromium.launch({ headless: true, channel: process.env.ELAKAR_BROWSER_CHANNEL || "chrome" });
  let learner, studio;
  try {
    learner = await browser.newPage({ viewport: { width: 390, height: 844 } });
    studio = await browser.newPage({ viewport: { width: 1220, height: 900 } });
    for (const [page, token] of [[learner, process.env.ELAKAR_AI_PROVIDER], [studio, process.env.ELAKAR_AI_ADMIN]]) {
      page.setDefaultTimeout(90000);
      page.on("pageerror", error => console.error("Browser error", error.message.slice(0, 250)));
      page.on("requestfailed", request =>
        console.error("Failed request", new URL(request.url()).pathname, request.failure()?.errorText));
      page.on("response", response => {
        if (response.status() >= 400)
          console.error("HTTP", response.status(), new URL(response.url()).pathname);
      });
      // Send real browser fetches to the disposable API. CDP interception omits
      // uploaded file bytes from captured multipart request bodies.
      await page.addInitScript(({ api, token }) => {
        const send = globalThis.fetch.bind(globalThis);
        globalThis.fetch = (input, options) => {
          if (typeof input !== "string") return send(input, options);
          const url = new URL(input, location.href);
          if (!url.pathname.startsWith("/api/")) return send(input, options);
          const headers = new Headers(options?.headers);
          headers.set("Authorization", "Bearer " + token);
          headers.set("X-Elakar-Client", "native");
          return send(api + url.pathname + url.search, { ...options, headers });
        };
      }, { api, token });
    }
    await learner.goto(web + "/quiz?badge=safety&quiz=lesson-1-quiz");
    await learner.getByRole("button", { name: "কুইজ শুরু করুন", exact: true }).click();
    await learner.getByText("প্রশ্ন 1", { exact: true }).waitFor();
    const reply = learner.getByTestId("ai-reply");
    const initial = "Thanda kom beshi kore";
    await reply.fill(initial);
    await learner.getByRole("button", { name: "ইংরেজিতে দেখুন", exact: true }).click();
    await learner.getByText("Question 1", { exact: true }).waitFor();
    assert.equal(await reply.inputValue(), initial);
    await learner.getByRole("button", { name: "Send reply", exact: true }).click();
    await learner.getByTestId("ai-question-1").waitFor();
    await learner.reload();
    await learner.getByText(initial, { exact: true }).waitFor();
    assert.equal(await learner.getByTestId("ai-question-2").count(), 0);
    for (let i = 1; i < 5; i++) {
      await learner.getByTestId("ai-question-" + i).waitFor();
      await reply.fill(i === 4 ? "Contradiction: no" : "প্রাসঙ্গিক উত্তর");
      await learner.getByRole("button", { name: "উত্তর পাঠান", exact: true }).click();
    }
    await learner.getByText("কুইজের স্কোর: ৪/৫", { exact: true }).waitFor();
    assert.equal(await learner.getByTestId(/^ai-grade-/).count(), 5);
    await learner.getByRole("button", { name: "ইংরেজিতে দেখুন", exact: true }).click();
    await learner.getByText("Quiz score: 4/5", { exact: true }).waitFor();
    console.log("PASS browser quiz switches languages, keeps drafts and saved replies, and displays five judgments");

    await studio.goto(web + "/admin/courses/fundamental-electrician");
    await studio.getByRole("tab", { name: "পিডিএফ উৎস", exact: true }).waitFor();
    await studio.getByTestId("admin-language").click();
    await studio.getByRole("tab", { name: "PDF sources", exact: true }).waitFor();
    await studio.getByLabel("Choose PDFs").setInputFiles(process.env.ELAKAR_AI_FIXTURE_PDF);
    await studio.getByLabel("Edition or date").fill("Synthetic 1");
    await studio.getByLabel("Permission record").fill("Synthetic disposable fixture");
    const upload = studio.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().endsWith("/pdf-imports"));
    await studio.getByTestId("ai-import-start").click();
    const uploaded = await upload;
    assert.equal(uploaded.status(), 200, await uploaded.text());
    await studio.getByText("Five draft lessons are ready for review.", { exact: true }).waitFor();
    await studio.getByText(/Uploaded · .* of .* bytes/).waitFor();
    await studio.getByText("synthetic.pdf · Extracted", { exact: true }).click();
    await studio.getByText("Page 1 · PDF text", { exact: true }).waitFor();
    await studio.getByRole("checkbox").check();
    await studio.getByTestId("ai-import-apply").click();
    await studio.getByTestId("admin-preview").click();
    await studio.getByText("Read the source example.", { exact: true }).first().waitFor();
    await studio.getByTestId("admin-language").click();
    await studio.getByText("উৎসের উদাহরণ পড়ুন।", { exact: true }).first().waitFor();
    assert.equal(await studio.getByTestId("admin-add-quiz").count(), 0);
    console.log("PASS browser Course Studio uploads a PDF, reviews a draft and previews the five lessons in both languages");
  } catch (error) {
    for (const page of [learner, studio].filter(Boolean))
      console.error(page.url(), (await page.locator("body").innerText()).slice(0, 1200));
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
