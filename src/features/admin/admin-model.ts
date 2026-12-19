/**
 * Course-authoring response types and immutable editing helpers. Unlike learner
 * models, these private contracts include correct answers and draft concurrency versions.
 */
import type { BadgeType, ServiceCategory } from "@/domain/services";
import type { adminEn } from "@/i18n/admin";
import type { LessonBlock } from "@/domain/lesson-block";

export type AdminQuestion = {
  questionText: string;
  questionBn: string;
  options: string[];
  optionsBn: string[];
  answer: number;
};
export type AdminLesson = {
  id: string;
  title: string;
  titleBn: string;
  blocks: LessonBlock[];
};
export type AdminQuiz = {
  id: string;
  title: string;
  titleBn: string;
  lessonIds: string[];
  questions: AdminQuestion[];
  attemptSize?: number;
};
export type AdminCourse = {
  schemaVersion: 1 | 2 | 3;
  id: string;
  badge: BadgeType;
  service: ServiceCategory | "all";
  title: string;
  titleBn: string;
  lessons: AdminLesson[];
  quizzes: AdminQuiz[];
};
export type AdminCourseDetail = {
  course: AdminCourse;
  version: number;
  publishedRevision: string | null;
  dirty: boolean;
};
export type AdminCourseSummary = Omit<
  AdminCourse,
  "schemaVersion" | "lessons" | "quizzes"
> & {
  lessonCount: number;
  quizCount: number;
  version: number;
  publishedRevision: string | null;
  dirty: boolean;
};
export type AdminUser = {
  id: string;
  username: string;
  mustChangePassword: boolean;
};
export type AdminIssue = { path: string; message: string; messageBn: string };

// Generate IDs once when adding content, independent of its translated title
// or position. Existing references therefore survive authoring edits and reordering.
export function stableId(prefix: string, existing: string[] = []): string {
  let id: string;
  do {
    id = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  } while (existing.includes(id));
  return id;
}
export function createCourse(
  badge: BadgeType,
  service: ServiceCategory | "all",
): AdminCourse {
  return {
    schemaVersion: 3,
    id: `${badge}-${service.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    badge,
    service,
    title: "",
    titleBn: "",
    lessons: [],
    quizzes: [],
  };
}
export function blankQuestion(): AdminQuestion {
  return {
    questionText: "",
    questionBn: "",
    options: ["", "", "", ""],
    optionsBn: ["", "", "", ""],
    answer: -1,
  };
}
export function resizeQuestions(
  questions: AdminQuestion[],
  count: number,
): AdminQuestion[] {
  return Array.from(
    { length: count },
    (_, i) => questions[i] ?? blankQuestion(),
  );
}
export function moveItem<T>(items: T[], from: number, offset: number): T[] {
  const to = from + offset;
  if (from < 0 || from >= items.length || to < 0 || to >= items.length)
    return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
// Remove the deleted lesson from group coverage without deleting the group's
// questions. Publication validation will require the author to repair incomplete coverage.
export function removeLesson(course: AdminCourse, id: string): AdminCourse {
  return {
    ...course,
    lessons: course.lessons.filter((x) => x.id !== id),
    quizzes: course.quizzes.map((q) => ({
      ...q,
      lessonIds: q.lessonIds.filter((x) => x !== id),
    })),
  };
}
// Resolve endpoint IDs against current lesson order. Store the whole contiguous
// range so the learner workflow can derive a single review boundary for combined quizzes.
export function lessonRange(
  lessons: AdminLesson[],
  first: string,
  last: string,
): string[] {
  const start = lessons.findIndex((x) => x.id === first);
  const end = lessons.findIndex((x) => x.id === last);
  return start < 0 || end < 0
    ? []
    : lessons.slice(start, Math.max(start, end) + 1).map((x) => x.id);
}
export function newBlock(type: LessonBlock["type"]): LessonBlock {
  switch (type) {
    case "heading":
      return { type, text: "", textBn: "", level: 2 };
    case "paragraph":
      return { type, text: "", textBn: "" };
    case "list":
      return { type, items: [""], itemsBn: [""] };
    case "table":
      return {
        type,
        headers: ["", ""],
        headersBn: ["", ""],
        rows: [["", ""]],
        rowsBn: [["", ""]],
      };
    case "image":
      return { type, src: "", alt: "", altBn: "", width: 0, height: 0 };
  }
}

// Validation paths are server coordinates, not author-facing labels. Resolve them
// against the submitted document so repeated generic messages still locate a field.
export function adminIssueLocation(
  path: string,
  course: AdminCourse,
  language: "bn" | "en",
  t: (key: keyof typeof adminEn) => string,
): string {
  const number = (index: number) =>
    new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-US").format(
      index + 1,
    );
  const indexOf = (name: string) => {
    const match = path.match(new RegExp(`(?:^|\\.)${name}\\[(\\d+)\\]`));
    return match ? Number(match[1]) : null;
  };
  const named = (
    label: string,
    index: number,
    item?: { title: string; titleBn: string },
  ) => {
    const title =
      item &&
      ((language === "bn" ? item.titleBn : item.title) ||
        item.title ||
        item.titleBn);
    return `${label} ${number(index)}${title ? ` — ${title}` : ""}`;
  };
  const parts: string[] = [];
  const lessonIndex = indexOf("lessons");
  const quizIndex = indexOf("quizzes");
  if (lessonIndex !== null)
    parts.push(
      named(t("adminLesson"), lessonIndex, course.lessons[lessonIndex]),
    );
  if (quizIndex !== null)
    parts.push(named(t("adminQuiz"), quizIndex, course.quizzes[quizIndex]));
  const blockIndex = indexOf("blocks");
  if (blockIndex !== null) {
    const block =
      lessonIndex !== null
        ? course.lessons[lessonIndex]?.blocks[blockIndex]
        : undefined;
    const names = {
      heading: "adminHeading",
      paragraph: "adminParagraph",
      list: "adminList",
      table: "adminTable",
      image: "adminImage",
    } as const;
    parts.push(
      `${t("adminBlock")} ${number(blockIndex)}${block ? ` (${t(names[block.type])})` : ""}`,
    );
  }
  const questionIndex = indexOf("questions");
  const optionIndex = indexOf("options") ?? indexOf("optionsBn");
  if (questionIndex !== null)
    parts.push(`${t("adminQuestion")} ${number(questionIndex)}`);
  if (optionIndex !== null)
    parts.push(`${t("adminOption")} ${number(optionIndex)}`);
  const listIndex = indexOf("items") ?? indexOf("itemsBn");
  if (listIndex !== null)
    parts.push(`${t("adminListItem")} ${number(listIndex)}`);
  const headerIndex = indexOf("headers") ?? indexOf("headersBn");
  if (headerIndex !== null)
    parts.push(`${t("adminColumn")} ${number(headerIndex)}`);
  const row = path.match(/\.rows(?:Bn)?\[(\d+)\](?:\[(\d+)\])?/);
  if (row) {
    parts.push(`${t("adminRow")} ${number(Number(row[1]))}`);
    if (row[2] !== undefined)
      parts.push(`${t("adminColumn")} ${number(Number(row[2]))}`);
  }
  if (!parts.length)
    parts.push(
      t(
        path === "lessons"
          ? "adminLessons"
          : path === "quizzes"
            ? "adminAssessment"
            : "adminDetails",
      ),
    );
  const property = (path.split(".").at(-1) ?? "").replace(/\[.*$/, "");
  const fields: Partial<Record<string, keyof typeof adminEn>> = {
    title: "adminTitle",
    titleBn: "adminTitle",
    text: "adminText",
    textBn: "adminText",
    body: "adminText",
    bodyBn: "adminText",
    questionText: "adminText",
    questionBn: "adminText",
    answer: "adminCorrectAnswer",
    level: "adminHeadingLevel",
    alt: "adminAlt",
    altBn: "adminAlt",
    src: "adminImage",
    width: "adminWidth",
    height: "adminHeight",
    badge: "adminBadge",
    service: "adminService",
    id: "adminReference",
    lessonIds: "adminLessonRange",
    attemptSize: "adminAttemptSize",
  };
  const field = fields[property];
  if (field) parts.push(t(field));
  else if (property === "questions" && questionIndex === null)
    parts.push(
      t(
        quizIndex !== null && course.quizzes[quizIndex]?.attemptSize != null
          ? "adminBankSize"
          : "adminQuestionCount",
      ),
    );
  else if (property === "blocks" && blockIndex === null)
    parts.push(t("adminContent"));
  else if (
    (property === "options" || property === "optionsBn") &&
    optionIndex === null
  )
    parts.push(t("adminOption"));
  else if (
    (property === "items" || property === "itemsBn") &&
    listIndex === null
  )
    parts.push(t("adminList"));
  else if (
    (property === "headers" || property === "headersBn") &&
    headerIndex === null
  )
    parts.push(t("adminColumn"));
  else if ((property === "rows" || property === "rowsBn") && !row)
    parts.push(t("adminRow"));
  if (
    [
      "title",
      "text",
      "body",
      "questionText",
      "options",
      "items",
      "headers",
      "rows",
      "alt",
    ].includes(property)
  )
    parts.push(t("adminEnglish"));
  else if (
    [
      "titleBn",
      "textBn",
      "bodyBn",
      "questionBn",
      "optionsBn",
      "itemsBn",
      "headersBn",
      "rowsBn",
      "altBn",
    ].includes(property)
  )
    parts.push(t("adminBengali"));
  return parts.join(" · ");
}
