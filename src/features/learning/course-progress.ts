/**
 * Pure progress rules shared by module, lesson, quiz and request code. They derive
 * the next required step and displayed percentage from server-supplied review/pass state.
 */
import { isModularCourse, type Course } from "./learning-model";

// Ordered group coverage is validated by the catalog; URLs never select a group.
export function courseProgress(course: Course) {
  const modular = isModularCourse(course);
  const quiz = modular
    ? course.quizzes?.find((group) => !course.passedQuizIds?.includes(group.id))
    : undefined;
  // The first unpassed group defines the review boundary, including combined
  // lessons. A URL does not get to skip forward by selecting an arbitrary lesson/group.
  const boundary = quiz
    ? course.lessons.findIndex(
        (lesson) => lesson.id === quiz.lessonIds[quiz.lessonIds.length - 1],
      ) + 1
    : course.lessonCount;
  const finished = modular && !quiz;
  const quizDue = !finished && course.completed >= boundary;
  return {
    quiz,
    finished,
    quizDue,
    lessonIndex: Math.max(
      0,
      Math.min(
        quizDue ? boundary - 1 : course.completed,
        course.lessonCount - 1,
      ),
    ),
  };
}

// Lessons and quiz groups each contribute one step, including combined quizzes.
// Legacy quiz submission resets its review counter even on success. A pending
// qualifying attempt or earned badge therefore proves the whole legacy module.
export function moduleProgress(course: Course, legacyQuizPassed = false) {
  const reviewed =
    !isModularCourse(course) && legacyQuizPassed
      ? course.lessons.length
      : Number.isFinite(course.completed)
        ? course.completed
        : 0;
  const lessonDone = course.lessons.map((_, index) => index < reviewed);
  // Schema 2 always follows the current revision's recorded group passes.
  // An older earned badge alone cannot mark newly published modular material complete.
  const quizDone = isModularCourse(course)
    ? (course.quizzes ?? []).map(
        (quiz) => course.passedQuizIds?.includes(quiz.id) ?? false,
      )
    : [legacyQuizPassed];
  const totalCount = lessonDone.length + quizDone.length;
  const completedCount = [...lessonDone, ...quizDone].filter(Boolean).length;
  return {
    lessonDone,
    quizDone,
    totalCount,
    completedCount,
    percent: totalCount ? Math.round((completedCount / totalCount) * 100) : 0,
    finished: totalCount > 0 && completedCount === totalCount,
  };
}
