/* global __dirname */
/**
 * Exercises real Query/cache helpers with fixture documents to protect dirty
 * drafts, concurrency versions, publication refresh and stale-session write isolation.
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "../../..");
const load = require(
  path.join(root, "scripts/test-support/load-typescript.cjs"),
)(root);

async function main() {
  const draftPath = path.join(__dirname, "admin-draft.ts");
  assert.equal(
    fs.existsSync(draftPath),
    true,
    "admin working drafts need an explicit snapshot-adoption boundary",
  );
  const { adoptAdminDetail, receiveAdminDetail, isAdminDraftDirty } =
    load(draftPath);
  const { adminQueryKeys, commitAdminDetail } = load(
    "src/features/admin/admin-cache.ts",
  );
  const { createQueryClient } = load("src/lib/query/client.ts");
  const { SessionScope, resetSessionQueries } = load(
    "src/lib/query/session-scope.ts",
  );
  const { queryKeys } = load("src/lib/query/keys.ts");
  const original = {
    course: {
      schemaVersion: 2,
      id: "safety-all",
      badge: "safety",
      service: "all",
      title: "Original",
      titleBn: "প্রথম",
      lessons: [],
      quizzes: [],
    },
    version: 1,
    publishedRevision: "r1",
    dirty: false,
  };
  const newer = {
    ...original,
    course: { ...original.course, title: "Other author" },
    version: 2,
  };

  // Removing the dirty check would replace local edits and silently advance the version used by Save.
  const initial = adoptAdminDetail("editor", original);
  const dirty = {
    ...initial,
    course: { ...initial.course, title: "My unsaved edit" },
  };
  assert.equal(isAdminDraftDirty(dirty), true);
  const afterRefresh = receiveAdminDetail(dirty, "editor", newer);
  assert.equal(afterRefresh.course.title, "My unsaved edit");
  assert.equal(
    afterRefresh.confirmed.version,
    1,
    "dirty edits retain their original concurrency version",
  );
  assert.equal(
    original.course.title,
    "Original",
    "editing never changes the cached confirmed document",
  );
  assert.equal(
    receiveAdminDetail(initial, "editor", newer).course.title,
    "Other author",
    "a clean working copy can follow a refreshed snapshot",
  );
  const discarded = adoptAdminDetail("editor", newer);
  assert.equal(
    isAdminDraftDirty(discarded),
    false,
    "explicit discard/reload adopts the authoritative course",
  );
  assert.equal(
    receiveAdminDetail(dirty, "different-editor", newer).course.title,
    "Other author",
    "another administrator cannot inherit the previous working copy",
  );

  const client = createQueryClient();
  try {
    const scope = new SessionScope();
    const generation = scope.generation;
    const providerSession = queryKeys.providerSession(0);
    const learnerSafety = [
      ...queryKeys.provider(0, "provider"),
      "course",
      "safety",
    ];
    const learnerTrade = [
      ...queryKeys.provider(0, "provider"),
      "course",
      "fundamental",
    ];
    client.setQueryData(providerSession, { id: "provider" });
    client.setQueryData(learnerSafety, { revision: "r1" });
    client.setQueryData(learnerTrade, { revision: "trade-r1" });
    client.setQueryData(adminQueryKeys.courses(generation, "editor"), []);
    assert.equal(
      await commitAdminDetail(client, scope, generation, "editor", newer),
      true,
    );
    assert.equal(
      client.getQueryData(
        adminQueryKeys.course(generation, "editor", "safety-all"),
      ).version,
      2,
    );
    assert.equal(
      client.getQueryState(adminQueryKeys.courses(generation, "editor"))
        .isInvalidated,
      true,
    );
    assert.equal(
      client.getQueryState(learnerSafety).isInvalidated,
      false,
      "saving a private draft does not refresh published learning",
    );
    await commitAdminDetail(client, scope, generation, "editor", newer, true);
    assert.equal(
      client.getQueryState(learnerSafety).isInvalidated,
      true,
      "publication refreshes the matching learner course",
    );
    assert.equal(client.getQueryState(learnerTrade).isInvalidated, false);

    // Hold an older GET open across a successful save, then release it. The
    // confirmed newer cache value must win even though the old network work finishes last.
    let resolveOldRead;
    const oldRead = client
      .fetchQuery({
        queryKey: adminQueryKeys.course(generation, "editor", "safety-all"),
        queryFn: () =>
          new Promise((resolve) => {
            resolveOldRead = resolve;
          }),
      })
      .catch(() => undefined);
    await commitAdminDetail(client, scope, generation, "editor", newer);
    resolveOldRead(original);
    await oldRead;
    assert.equal(
      client.getQueryData(
        adminQueryKeys.course(generation, "editor", "safety-all"),
      ).version,
      2,
      "an older in-flight GET cannot overwrite a successful save",
    );

    // Removing the generation guard would repopulate signed-out answers with a late save result.
    scope.advance();
    await resetSessionQueries(client, "admin");
    client.setQueryData(queryKeys.adminSession(scope.generation), {
      id: "next-editor",
    });
    assert.equal(
      await commitAdminDetail(client, scope, generation, "editor", newer, true),
      false,
    );
    assert.equal(
      client.getQueryData(
        adminQueryKeys.course(generation, "editor", "safety-all"),
      ),
      undefined,
    );
    assert.deepEqual(
      client.getQueryData(queryKeys.adminSession(scope.generation)),
      { id: "next-editor" },
    );
    assert.deepEqual(
      client.getQueryData(providerSession),
      { id: "provider" },
      "administrator transitions leave the provider realm intact",
    );
    console.log(
      "PASS admin dirty-draft refresh, explicit adoption, cache publication and stale-save isolation",
    );
  } finally {
    client.clear();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
