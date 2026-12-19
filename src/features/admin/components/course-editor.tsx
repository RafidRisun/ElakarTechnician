/**
 * Course Studio workflow coordinating an owned working draft, server versions,
 * lesson/quiz forms, preview, save/publish and explicit discard/navigation decisions.
 */
import { usePreventRemove, useRouter } from "expo-router";
import { ElementRef, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import tw from "twrnc";
import { AppText, HeadingText, colors } from "@/components/app-ui";
import { LessonBlocks } from "@/components/lesson-blocks";
import { useAdmin } from "@/features/admin/admin-session";
import { useI18n } from "@/context/i18n-context";
import { categoryLabel } from "@/data/app-data";
import { AdminApiError } from "@/features/admin/admin-api";
import {
  AdminCourse,
  AdminCourseDetail,
  AdminLesson,
  adminIssueLocation,
  moveItem,
  newBlock,
  removeLesson,
  stableId,
} from "@/features/admin/admin-model";
import {
  adoptAdminDetail,
  receiveAdminDetail,
  isAdminDraftDirty,
  type AdminDraft,
} from "../admin-draft";
import { useAdminCourse, useAdminCourseActions } from "../admin-queries";
import type { LessonBlock } from "@/domain/lesson-block";

import { AdminBlockEditor } from "./block-editor";
import { AdminLoginForm } from "./login-form";
import PdfSources from "./pdf-sources";
import SourceReferences from "./source-references";
import {
  AdminButton,
  AdminConfirm,
  AdminError,
  AdminLoading,
  AdminNotice,
  AdminPage,
  AdminPair,
  AdminPanel,
} from "./ui";

type Confirmation = {
  title: string;
  detail: string;
  label: string;
  action: () => void;
};
type Tab = "sources" | "details" | "lessons" | "quizzes" | "preview";

export function AdminCourseEditor({ id }: { id: string }) {
  const { t, language, formatNumber } = useI18n();
  const router = useRouter();
  const {
    user,
    recoveryOwnerId,
    generation,
    isCurrentGeneration,
    setNavigationGuard,
    navigate,
  } = useAdmin();
  const { width } = useWindowDimensions();
  const resource = useAdminCourse(id);
  const actions = useAdminCourseActions();
  // An expiry owner hint keeps the hidden working copy associated with its
  // author. currentDraft below still requires an authenticated matching user to expose content.
  const ownerId = user?.id ?? recoveryOwnerId ?? undefined;
  const [draft, setDraft] = useState<AdminDraft | null>(null);
  const [observed, setObserved] = useState<{
    ownerId: string | undefined;
    detail: AdminCourseDetail | undefined;
  }>({ ownerId: undefined, detail: undefined });
  const currentDraft = user && draft?.ownerId === user.id ? draft : null;
  const course = currentDraft?.course ?? null;
  const detail = currentDraft?.confirmed ?? null;
  const [reloading, setReloading] = useState(false);
  const loading = resource.isPending || reloading;
  const [actionError, setError] = useState<unknown>(null);
  const error = actionError ?? resource.error;
  const [notice, setNotice] = useState<"saved" | "published" | null>(null);
  const [working, setWorking] = useState<"save" | "publish" | "import" | null>(
    null,
  );
  const [uploading, setUploading] = useState(false);
  const lock = useRef(false);
  const pageRef = useRef<ElementRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<Tab>("sources");
  const [selectedLesson, setSelectedLesson] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [departureAllowed, setDepartureAllowed] = useState(false);
  const unsaved =
    !!draft && draft.ownerId === ownerId && isAdminDraftDirty(draft);
  const busy = !!working || uploading;
  const adopt = useCallback(
    (result: AdminCourseDetail) => {
      if (!user) return;
      setDraft(adoptAdminDetail(user.id, result));
      setSelectedLesson((current) =>
        result.course.lessons.some((x) => x.id === current)
          ? current
          : (result.course.lessons[0]?.id ?? ""),
      );
    },
    [user],
  );
  // Adopt a refreshed snapshot only through the draft boundary. Dirty same-owner
  // edits retain their content/version; changing administrator drops the old working copy.
  if (observed.ownerId !== ownerId || observed.detail !== resource.data) {
    setObserved({ ownerId, detail: resource.data });
    if (resource.data && user)
      setDraft((current) =>
        receiveAdminDetail(current, user.id, resource.data),
      );
    else if (observed.ownerId !== ownerId) setDraft(null);
    if (observed.ownerId !== ownerId) {
      setError(null);
      setNotice(null);
      setConfirmation(null);
    }
  }
  // SDK 58 requires repeat()/disablePrevention and a false prevention flag to continue.
  const disablePrevention = usePreventRemove(
    (unsaved || busy) && !departureAllowed,
    ({ repeat }) => {
      if (busy) return;
      setConfirmation({
        title: t("adminLeaveTitle"),
        detail: t("adminLeaveDetail"),
        label: t("adminLeave"),
        action: () => {
          if (detail) adopt(detail);
          setDepartureAllowed(true);
          repeat();
        },
      });
    },
  );
  const confirmLeave = useCallback(
    (action: () => void) => {
      if (busy) return;
      if (!unsaved) {
        action();
        return;
      }
      setConfirmation({
        title: t("adminLeaveTitle"),
        detail: t("adminLeaveDetail"),
        label: t("adminLeave"),
        action: () => {
          if (detail) adopt(detail);
          setDepartureAllowed(true);
          disablePrevention();
          action();
        },
      });
    },
    [busy, unsaved, t, disablePrevention, detail, adopt],
  );
  useEffect(() => {
    setNavigationGuard(confirmLeave);
    return () => setNavigationGuard(null);
  }, [confirmLeave, setNavigationGuard]);
  // All controlled form edits replace the working course and re-arm leave
  // protection. Query's confirmed snapshot is never mutated by individual fields.
  const change = (next: AdminCourse) => {
    if (next.schemaVersion === 3) {
      next = {
        ...next,
        quizzes: next.lessons.map((lesson) => ({
          id: lesson.id + "-quiz",
          title: lesson.title,
          titleBn: lesson.titleBn,
          lessonIds: [lesson.id],
          questions: [],
        })),
      };
    }
    setDraft((current) => (current ? { ...current, course: next } : current));
    setNotice(null);
    setDepartureAllowed(false);
    if (error instanceof AdminApiError && error.code === "invalid_course")
      setError(null);
  };
  // Persist the whole private draft with its confirmed concurrency version. A
  // confirmed response becomes the new clean baseline; failures leave edits available.
  const save = async () => {
    if (lock.current || course?.schemaVersion !== 3 || !detail || uploading)
      return;
    lock.current = true;
    setWorking("save");
    setError(null);
    setNotice(null);
    try {
      const result = await actions.save(course, detail.version);
      if (result) {
        adopt(result);
        setNotice("saved");
      }
    } catch (e) {
      if (isCurrentGeneration(generation)) setError(e);
    } finally {
      lock.current = false;
      setWorking(null);
    }
  };
  // Publication only uses a saved clean draft/version. It is distinct from Save
  // because the backend validates completeness and creates the learner-visible snapshot.
  const publish = async () => {
    if (
      lock.current ||
      course?.schemaVersion !== 3 ||
      !detail ||
      unsaved ||
      uploading
    )
      return;
    lock.current = true;
    setWorking("publish");
    setError(null);
    setNotice(null);
    try {
      const result = await actions.publish(id, detail.version);
      if (result) {
        adopt(result);
        setNotice("published");
      }
    } catch (e) {
      if (isCurrentGeneration(generation)) setError(e);
    } finally {
      lock.current = false;
      setWorking(null);
    }
  };
  const applyImport = async (operation: string, position?: number) => {
    if (lock.current || !detail || unsaved || uploading) return null;
    lock.current = true;
    setWorking("import");
    setError(null);
    setNotice(null);
    try {
      const result = await actions.apply(
        id,
        operation,
        detail.version,
        position,
      );
      if (result) {
        adopt(result);
        setTab("lessons");
      }
      return result;
    } finally {
      lock.current = false;
      setWorking(null);
    }
  };
  // Explicit reload may adopt over edits, unlike background refresh. Callers
  // show discard confirmation when replacing the current working copy would lose changes.
  const retryLoad = () => {
    setReloading(true);
    setError(null);
    void resource
      .refetch()
      .then((result) => {
        if (result.data && !result.error && isCurrentGeneration(generation)) {
          adopt(result.data);
          setNotice(null);
        }
      })
      .finally(() => setReloading(false));
  };
  const reload = () =>
    setConfirmation({
      title: t("adminDiscardTitle"),
      detail: t("adminDiscardDetail"),
      label: t("adminDiscard"),
      action: retryLoad,
    });
  const adminError = error instanceof AdminApiError ? error : null;
  if (!course || !detail)
    return (
      <AdminPage>
        {loading ? (
          <AdminLoading />
        ) : error ? (
          <View style={tw`gap-4`}>
            <AdminError error={error} retry={retryLoad} />
            {adminError?.status === 401 ? (
              <AdminPanel title={t("adminLogin")}>
                <AdminLoginForm onSuccess={() => setError(null)} />
              </AdminPanel>
            ) : null}
          </View>
        ) : null}
      </AdminPage>
    );
  const bn = language === "bn";
  const lesson =
    course.lessons.find((x) => x.id === selectedLesson) ?? course.lessons[0];
  const title = (item: { title: string; titleBn: string }) =>
    (bn ? item.titleBn : item.title) || t("adminUntitled");
  const updateLesson = (next: AdminLesson) =>
    change({
      ...course,
      lessons: course.lessons.map((item) =>
        item.id === next.id ? next : item,
      ),
    });
  const addLesson = () => {
    const item: AdminLesson = {
      id: stableId(
        "lesson",
        course.lessons.map((x) => x.id),
      ),
      title: "",
      titleBn: "",
      blocks: [],
    };
    change({ ...course, lessons: [...course.lessons, item] });
    setSelectedLesson(item.id);
    setTab("lessons");
  };
  const blockName = (type: LessonBlock["type"]) =>
    t(
      type === "heading"
        ? "adminHeading"
        : type === "paragraph"
          ? "adminParagraph"
          : type === "list"
            ? "adminList"
            : type === "table"
              ? "adminTable"
              : "adminImage",
    );
  const showDeleteLesson = () => {
    if (!lesson) return;
    setConfirmation({
      title: t("adminDeleteLesson"),
      detail: t("adminDeleteLessonDetail"),
      label: t("adminDelete"),
      action: () => {
        const next = removeLesson(course, lesson.id);
        change(next);
        setSelectedLesson(next.lessons[0]?.id ?? "");
      },
    });
  };
  // A version conflict blocks further save/publish until explicit reload. Keeping
  // the original confirmed version prevents silently overwriting the competing update.
  const stale =
    adminError?.status === 409 && adminError.code === "edit_conflict";
  return (
    <AdminPage scrollRef={pageRef}>
      <View style={tw`gap-5`}>
        <View style={tw`self-start`}>
          <AdminButton
            label={t("adminBackCourses")}
            secondary
            small
            disabled={busy}
            onPress={() => navigate(() => router.push("/admin"))}
          />
        </View>
        <View style={tw`flex-row items-start justify-between flex-wrap gap-4`}>
          <View style={[tw`gap-2`, { flex: 1, minWidth: 220 }]}>
            <HeadingText
              accessibilityRole="header"
              style={tw`text-3xl font-bold`}
            >
              {title(course)}
            </HeadingText>
            <AppText style={tw`text-sm text-slate-500 leading-6`}>
              {course.service === "all"
                ? t("adminAllServices")
                : categoryLabel(course.service, language)}{" "}
              · {t(course.badge)}
            </AppText>
            <AppText
              accessibilityLiveRegion="polite"
              style={[tw`text-sm`, { color: unsaved ? "#A16207" : "#64748B" }]}
            >
              {unsaved ? t("adminUnsaved") : t("adminSavedState")} ·{" "}
              {!detail.publishedRevision
                ? t("adminDraftOnly")
                : detail.dirty
                  ? t("adminUnpublishedChanges")
                  : t("adminPublished")}
            </AppText>
          </View>
          <View style={tw`flex-row flex-wrap gap-3`}>
            <AdminButton
              label={
                working === "save" ? t("adminSaving") : t("adminSaveDraft")
              }
              secondary
              onPress={() => void save()}
              disabled={busy || loading || stale || course.schemaVersion !== 3}
              testID="admin-save-draft"
            />
            <AdminButton
              label={
                working === "publish" ? t("adminPublishing") : t("adminPublish")
              }
              onPress={() => void publish()}
              disabled={
                busy ||
                loading ||
                unsaved ||
                stale ||
                course.schemaVersion !== 3
              }
              testID="admin-publish"
            />
          </View>
        </View>
        {unsaved ? (
          <AppText style={tw`text-sm text-slate-500`}>
            {t("adminSaveFirst")}
          </AppText>
        ) : null}
        {notice ? (
          <AdminNotice tone="success">
            <AppText style={tw`text-sm leading-6 text-green-900`}>
              {t(notice === "saved" ? "adminSaved" : "adminPublishSuccess")}
            </AppText>
          </AdminNotice>
        ) : null}
        {error ? (
          <View style={tw`gap-4`}>
            <AdminError error={error} />
            {stale ? (
              <AdminButton
                label={t("adminReload")}
                secondary
                disabled={busy}
                onPress={reload}
                testID="admin-reload-course"
              />
            ) : null}
            {adminError?.issues.length ? (
              <AdminNotice tone="error">
                <HeadingText style={tw`text-base font-bold`}>
                  {t("adminIssues")}
                </HeadingText>
                {adminError.issues.map((issue, i) => (
                  <View key={i} style={tw`gap-1`}>
                    <AppText
                      style={tw`text-sm leading-6 font-semibold text-red-900`}
                    >
                      {adminIssueLocation(issue.path, course, language, t)}
                    </AppText>
                    <AppText style={tw`text-sm leading-7 text-red-900`}>
                      {bn ? issue.messageBn || issue.message : issue.message}
                    </AppText>
                  </View>
                ))}
              </AdminNotice>
            ) : null}
            {adminError?.status === 401 ? (
              <AdminPanel title={t("adminLogin")}>
                <AdminLoginForm
                  onSuccess={() => {
                    setError(null);
                  }}
                />
              </AdminPanel>
            ) : null}
          </View>
        ) : null}
      </View>
      <View
        accessibilityRole="tablist"
        style={tw`flex-row flex-wrap gap-2 border-b border-slate-200 pb-4`}
      >
        {(
          [
            ["sources", "aiSources"],
            ["details", "adminDetails"],
            ["lessons", "adminContent"],
            ["quizzes", "adminAssessment"],
            ["preview", "adminPreview"],
          ] as const
        )
          .filter(
            ([value]) => course.schemaVersion === 3 || value === "sources",
          )
          .map(([value, key]) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value, disabled: busy }}
              disabled={busy}
              onPress={() => setTab(value)}
              testID={`admin-${value === "preview" ? "preview" : `tab-${value}`}`}
              style={[
                tw`px-4 py-3 `,
                { backgroundColor: tab === value ? "#E7F0F7" : "transparent" },
              ]}
            >
              <AppText
                style={[
                  tw`text-sm font-semibold`,
                  { color: tab === value ? colors.urmi : "#64748B" },
                ]}
              >
                {t(key)}
              </AppText>
            </Pressable>
          ))}
      </View>
      <View
        style={
          tab === "sources" || course.schemaVersion !== 3
            ? undefined
            : { display: "none" }
        }
      >
        <PdfSources
          key={user?.id}
          id={id}
          version={detail.version}
          disabled={busy || unsaved || stale}
          currentLesson={
            course.schemaVersion === 3 && course.lessons.length === 5 && lesson
              ? course.lessons.indexOf(lesson)
              : undefined
          }
          onApply={applyImport}
        />
      </View>
      {course.schemaVersion === 3 && tab === "details" ? (
        <AdminPanel title={t("adminDetails")}>
          <AdminPair
            label={t("adminCourseTitle")}
            value={course.title}
            valueBn={course.titleBn}
            disabled={busy}
            onChange={(title, titleBn) => change({ ...course, title, titleBn })}
          />
        </AdminPanel>
      ) : null}
      {course.schemaVersion === 3 && tab === "lessons" ? (
        <View style={[tw`gap-5`, width >= 1180 && tw`flex-row items-start`]}>
          <View style={[tw`gap-4`, width >= 1180 && { width: 230 }]}>
            <View style={tw`flex-row justify-between items-center`}>
              <HeadingText style={tw`text-lg font-bold`}>
                {t("adminLessons")} ({formatNumber(course.lessons.length)})
              </HeadingText>
            </View>
            <ScrollView
              style={{ maxHeight: width >= 1180 ? 640 : 260 }}
              contentContainerStyle={tw`gap-2`}
            >
              {course.lessons.map((item, i) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: lesson?.id === item.id,
                    disabled: busy,
                  }}
                  disabled={busy}
                  onPress={() => setSelectedLesson(item.id)}
                  style={[
                    tw`p-3  border`,
                    {
                      backgroundColor:
                        lesson?.id === item.id ? "#EAF2F8" : "#fff",
                      borderColor:
                        lesson?.id === item.id ? "#8EB1CC" : "#E2E8F0",
                    },
                  ]}
                >
                  <AppText style={tw`text-sm leading-6 text-slate-700`}>
                    {formatNumber(i + 1)}. {title(item)}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
            <AdminButton
              label={t("adminAddLesson")}
              secondary
              disabled={busy || course.lessons.length >= 5}
              onPress={addLesson}
              testID="admin-add-lesson"
            />
          </View>
          <View style={[tw`flex-1 gap-5`, { minWidth: 0 }]}>
            {lesson ? (
              <>
                <AdminPanel
                  title={`${t("adminLesson")} ${formatNumber(course.lessons.indexOf(lesson) + 1)}`}
                >
                  <View style={tw`flex-row flex-wrap gap-2 justify-end`}>
                    <AdminButton
                      label={t("adminMoveUp")}
                      small
                      secondary
                      disabled={busy || course.lessons.indexOf(lesson) === 0}
                      onPress={() =>
                        change({
                          ...course,
                          lessons: moveItem(
                            course.lessons,
                            course.lessons.indexOf(lesson),
                            -1,
                          ),
                        })
                      }
                    />
                    <AdminButton
                      label={t("adminMoveDown")}
                      small
                      secondary
                      disabled={
                        busy ||
                        course.lessons.indexOf(lesson) ===
                          course.lessons.length - 1
                      }
                      onPress={() =>
                        change({
                          ...course,
                          lessons: moveItem(
                            course.lessons,
                            course.lessons.indexOf(lesson),
                            1,
                          ),
                        })
                      }
                    />
                    <AdminButton
                      label={t("adminDelete")}
                      small
                      secondary
                      danger
                      disabled={busy}
                      onPress={showDeleteLesson}
                    />
                  </View>
                  <AdminPair
                    label={t("adminTitle")}
                    value={lesson.title}
                    valueBn={lesson.titleBn}
                    disabled={busy}
                    onChange={(title, titleBn) =>
                      updateLesson({ ...lesson, title, titleBn })
                    }
                  />
                </AdminPanel>
                {lesson.blocks.map((block, i) => (
                  <AdminPanel
                    key={`${lesson.id}-${i}`}
                    title={`${formatNumber(i + 1)}. ${blockName(block.type)}`}
                  >
                    <View style={tw`flex-row flex-wrap gap-2 justify-end`}>
                      <AdminButton
                        label={`${t("adminMoveUp")} · ${blockName(block.type)} ${formatNumber(i + 1)}`}
                        small
                        secondary
                        disabled={busy || i === 0}
                        onPress={() =>
                          updateLesson({
                            ...lesson,
                            blocks: moveItem(lesson.blocks, i, -1),
                          })
                        }
                      />
                      <AdminButton
                        label={`${t("adminMoveDown")} · ${blockName(block.type)} ${formatNumber(i + 1)}`}
                        small
                        secondary
                        disabled={busy || i === lesson.blocks.length - 1}
                        onPress={() =>
                          updateLesson({
                            ...lesson,
                            blocks: moveItem(lesson.blocks, i, 1),
                          })
                        }
                      />
                      <AdminButton
                        label={`${t("adminDelete")} · ${blockName(block.type)} ${formatNumber(i + 1)}`}
                        small
                        secondary
                        danger
                        disabled={busy}
                        onPress={() =>
                          setConfirmation({
                            title: t("adminDeleteBlock"),
                            detail: t("adminDeleteBlockDetail"),
                            label: t("adminDelete"),
                            action: () =>
                              updateLesson({
                                ...lesson,
                                blocks: lesson.blocks.filter((_, n) => n !== i),
                              }),
                          })
                        }
                      />
                    </View>
                    <AdminBlockEditor
                      block={block}
                      disabled={busy}
                      onBusyChange={setUploading}
                      onError={(failure) => {
                        setError(failure);
                        pageRef.current?.scrollTo({ y: 0, animated: true });
                      }}
                      onChange={(next) =>
                        updateLesson({
                          ...lesson,
                          blocks: lesson.blocks.map((item, n) =>
                            n === i ? next : item,
                          ),
                        })
                      }
                    />
                    <SourceReferences
                      key={`${detail.version}-${selectedLesson}-${i}`}
                      sources={block.sources ?? []}
                      disabled={busy}
                      onChange={(sources) =>
                        updateLesson({
                          ...lesson,
                          blocks: lesson.blocks.map((item, n) =>
                            n === i ? { ...item, sources } : item,
                          ),
                        })
                      }
                    />
                  </AdminPanel>
                ))}
                <AdminPanel title={t("adminAddBlock")}>
                  <View style={tw`flex-row flex-wrap gap-3`}>
                    {(
                      [
                        "heading",
                        "paragraph",
                        "list",
                        "table",
                        "image",
                      ] as const
                    ).map((type) => (
                      <AdminButton
                        key={type}
                        label={blockName(type)}
                        secondary
                        disabled={busy || lesson.blocks.length >= 100}
                        testID={`admin-add-${type}`}
                        onPress={() =>
                          updateLesson({
                            ...lesson,
                            blocks: [...lesson.blocks, newBlock(type)],
                          })
                        }
                      />
                    ))}
                  </View>
                </AdminPanel>
              </>
            ) : (
              <AdminPanel title={t("adminNoLessons")} />
            )}
          </View>
        </View>
      ) : null}
      {tab === "quizzes" && course.schemaVersion === 3 ? (
        <AdminPanel title={t("adminAssessment")} detail={t("aiQuizAdmin")}>
          {course.lessons.map((item, i) => (
            <AppText key={item.id}>
              {t("moduleQuiz", { number: formatNumber(i + 1) })} · {title(item)}
            </AppText>
          ))}
        </AdminPanel>
      ) : null}
      {tab === "preview" && course.schemaVersion === 3 ? (
        <View testID="admin-preview-content" style={tw`gap-6`}>
          <AdminNotice>
            <AppText style={tw`text-sm leading-6`}>
              {t("adminPreviewDetail")}
            </AppText>
          </AdminNotice>
          {!course.lessons.length ? (
            <AdminPanel
              title={t("adminPreviewEmpty")}
              detail={t("aiPreviewEmpty")}
            />
          ) : (
            course.lessons.map((item, i) => (
              <AdminPanel
                key={item.id}
                title={`${formatNumber(i + 1)}. ${title(item)}`}
              >
                <LessonBlocks blocks={item.blocks} studio />
              </AdminPanel>
            ))
          )}
          {course.quizzes.map((item, i) => (
            <AdminPanel
              key={item.id}
              title={`${t("adminQuiz")} ${formatNumber(i + 1)} · ${title(item)}`}
            >
              <AppText>{t("aiQuizAdmin")}</AppText>
              {item.questions.map((question, q) => (
                <View key={q} style={tw`gap-2`}>
                  <AppText style={tw`text-base leading-7 font-semibold`}>
                    {formatNumber(q + 1)}.{" "}
                    {bn ? question.questionBn : question.questionText}
                  </AppText>
                  {(bn ? question.optionsBn : question.options).map(
                    (option, n) => (
                      <AppText
                        key={n}
                        style={[
                          tw`text-sm leading-7`,
                          {
                            color:
                              n === question.answer ? "#166534" : "#64748B",
                          },
                        ]}
                      >
                        {n === question.answer ? "✓" : "•"} {option}
                        {n === question.answer
                          ? ` (${t("adminCorrectAnswer")})`
                          : ""}
                      </AppText>
                    ),
                  )}
                </View>
              ))}
            </AdminPanel>
          ))}
        </View>
      ) : null}
      {confirmation ? (
        <AdminConfirm
          title={confirmation.title}
          detail={confirmation.detail}
          confirmLabel={confirmation.label}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            const action = confirmation.action;
            setConfirmation(null);
            action();
          }}
        />
      ) : null}
    </AdminPage>
  );
}
