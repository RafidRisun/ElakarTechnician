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
  AdminQuiz,
  adminIssueLocation,
  moveItem,
  newBlock,
  removeLesson,
  resizeQuestions,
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
import { AdminQuizEditor } from "./quiz-editor";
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
type Tab = "details" | "lessons" | "quizzes" | "preview";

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
  const [working, setWorking] = useState<"save" | "publish" | null>(null);
  const [uploading, setUploading] = useState(false);
  const lock = useRef(false);
  const pageRef = useRef<ElementRef<typeof ScrollView>>(null);
  const [tab, setTab] = useState<Tab>("lessons");
  const [selectedLesson, setSelectedLesson] = useState("");
  const [selectedQuiz, setSelectedQuiz] = useState("");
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
      setSelectedQuiz((current) =>
        result.course.quizzes.some((x) => x.id === current)
          ? current
          : (result.course.quizzes[0]?.id ?? ""),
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
    setDraft((current) => (current ? { ...current, course: next } : current));
    setNotice(null);
    setDepartureAllowed(false);
    if (error instanceof AdminApiError && error.code === "invalid_course")
      setError(null);
  };
  // Persist the whole private draft with its confirmed concurrency version. A
  // confirmed response becomes the new clean baseline; failures leave edits available.
  const save = async () => {
    if (lock.current || !course || !detail || uploading) return;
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
    if (lock.current || !course || !detail || unsaved || uploading) return;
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
  const quiz =
    course.quizzes.find((x) => x.id === selectedQuiz) ?? course.quizzes[0];
  const title = (item: { title: string; titleBn: string }) =>
    (bn ? item.titleBn : item.title) || t("adminUntitled");
  const updateLesson = (next: AdminLesson) =>
    change({
      ...course,
      lessons: course.lessons.map((item) =>
        item.id === next.id ? next : item,
      ),
    });
  const updateQuiz = (next: AdminQuiz) =>
    change({
      ...course,
      quizzes: course.quizzes.map((item) =>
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
  // Start coverage at the first unassigned lesson with five explicit unanswered
  // questions. The author can choose a combined range; publication validates full coverage.
  const addQuiz = () => {
    const unassigned = course.lessons.find(
      (item) => !course.quizzes.some((q) => q.lessonIds.includes(item.id)),
    );
    const item: AdminQuiz = {
      id: stableId(
        "quiz",
        course.quizzes.map((x) => x.id),
      ),
      title: "",
      titleBn: "",
      lessonIds: unassigned ? [unassigned.id] : [],
      attemptSize: 5,
      questions: resizeQuestions([], 5),
    };
    change({ ...course, quizzes: [...course.quizzes, item] });
    setSelectedQuiz(item.id);
    setTab("quizzes");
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
              disabled={busy || loading || stale}
              testID="admin-save-draft"
            />
            <AdminButton
              label={
                working === "publish" ? t("adminPublishing") : t("adminPublish")
              }
              onPress={() => void publish()}
              disabled={busy || loading || unsaved || stale}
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
            ["details", "adminDetails"],
            ["lessons", "adminContent"],
            ["quizzes", "adminAssessment"],
            ["preview", "adminPreview"],
          ] as const
        ).map(([value, key]) => (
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
      {tab === "details" ? (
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
      {tab === "lessons" ? (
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
              disabled={busy || course.lessons.length >= 50}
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
      {tab === "quizzes" ? (
        <View style={tw`gap-5`}>
          <AdminPanel title={t("adminAssessment")} detail={t("adminQuizHelp")}>
            <View style={tw`flex-row flex-wrap gap-3`}>
              {course.quizzes.map((item, i) => (
                <AdminButton
                  key={item.id}
                  label={`${formatNumber(i + 1)}. ${title(item)}`}
                  secondary={item.id !== quiz?.id}
                  disabled={busy}
                  onPress={() => setSelectedQuiz(item.id)}
                />
              ))}
              <AdminButton
                label={t("adminAddQuiz")}
                secondary
                disabled={
                  busy || !course.lessons.length || course.quizzes.length >= 50
                }
                onPress={addQuiz}
                testID="admin-add-quiz"
              />
            </View>
          </AdminPanel>
          {quiz ? (
            <AdminPanel
              title={`${t("adminQuiz")} ${formatNumber(course.quizzes.indexOf(quiz) + 1)}`}
            >
              <View style={tw`flex-row flex-wrap gap-2 justify-end`}>
                <AdminButton
                  label={t("adminMoveUp")}
                  small
                  secondary
                  disabled={busy || course.quizzes.indexOf(quiz) === 0}
                  onPress={() =>
                    change({
                      ...course,
                      quizzes: moveItem(
                        course.quizzes,
                        course.quizzes.indexOf(quiz),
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
                    course.quizzes.indexOf(quiz) === course.quizzes.length - 1
                  }
                  onPress={() =>
                    change({
                      ...course,
                      quizzes: moveItem(
                        course.quizzes,
                        course.quizzes.indexOf(quiz),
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
                  onPress={() =>
                    setConfirmation({
                      title: t("adminDeleteQuiz"),
                      detail: t("adminDeleteQuizDetail"),
                      label: t("adminDelete"),
                      action: () => {
                        const quizzes = course.quizzes.filter(
                          (item) => item.id !== quiz.id,
                        );
                        change({ ...course, quizzes });
                        setSelectedQuiz(quizzes[0]?.id ?? "");
                      },
                    })
                  }
                />
              </View>
              <AdminQuizEditor
                key={quiz.id}
                quiz={quiz}
                course={course}
                disabled={busy}
                onChange={updateQuiz}
              />
            </AdminPanel>
          ) : null}
        </View>
      ) : null}
      {tab === "preview" ? (
        <View testID="admin-preview-content" style={tw`gap-6`}>
          <AdminNotice>
            <AppText style={tw`text-sm leading-6`}>
              {t("adminPreviewDetail")}
            </AppText>
          </AdminNotice>
          {!course.lessons.length ? (
            <AdminPanel title={t("adminPreviewEmpty")} />
          ) : (
            course.lessons.map((item, i) => (
              <AdminPanel
                key={item.id}
                title={`${formatNumber(i + 1)}. ${title(item)}`}
              >
                <LessonBlocks blocks={item.blocks} />
              </AdminPanel>
            ))
          )}
          {course.quizzes.map((item, i) => (
            <AdminPanel
              key={item.id}
              title={`${t("adminQuiz")} ${formatNumber(i + 1)} · ${title(item)}`}
            >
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
