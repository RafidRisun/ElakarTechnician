import { Course } from './api';

// Ordered group coverage is validated by the catalog; URLs never select a group.
export function courseProgress(course: Course) {
  const modular = course.schemaVersion === 2;
  const quiz = modular ? course.quizzes?.find(group => !course.passedQuizIds?.includes(group.id)) : undefined;
  const boundary = quiz ? course.lessons.findIndex(lesson => lesson.id === quiz.lessonIds[quiz.lessonIds.length - 1]) + 1 : course.lessonCount;
  const finished = modular && !quiz;
  const quizDue = !finished && course.completed >= boundary;
  return { quiz, finished, quizDue, lessonIndex: Math.max(0, Math.min(quizDue ? boundary - 1 : course.completed, course.lessonCount - 1)) };
}
