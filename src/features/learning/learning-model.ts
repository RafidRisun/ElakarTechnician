/**
 * Learner course/attempt response contracts, including legacy schema 1 and
 * revision-scoped schema 2 groups. Questions expose choices without administrator answer keys.
 */
import type { BadgeType } from "@/domain/services";

import type { LessonBlock } from "@/domain/lesson-block";
export type CourseQuestion = {
  questionText: string;
  questionBn: string;
  options: string[];
  optionsBn: string[];
};
export type CourseQuiz = {
  id: string;
  title: string;
  titleBn: string;
  lessonIds: string[];
  questions: CourseQuestion[];
  attemptSize?: number;
};
export type QuizDraw = { id: string; questions: CourseQuestion[] };

type PilotText = { en: string; bn: string };
export type PilotSession = {
  id: string;
  revision: string;
  turns: { question: PilotText; answer: string | null }[];
  grades: { credit: boolean; quote: string; reason: PilotText }[] | null;
  score: number | null;
};

export function pilotStep(session: PilotSession | null) {
  if (!session) return "start";
  const { turns, grades, score } = session;
  if (
    turns.length === 5 &&
    turns.every((turn) => turn.answer !== null) &&
    grades?.length === 5 &&
    score !== null
  )
    return "result";
  if (turns.length <= 5 && turns[turns.length - 1]?.answer === null)
    return "answer";
  // Opening generation, a follow-up, and final grading can each be resumed.
  return "resume";
}

export type Course = {
  id?: string;
  revision?: string;
  schemaVersion?: number;
  badge: BadgeType;
  title: string;
  titleBn: string;
  completed: number;
  lessonCount: number;
  lessons: {
    id?: string;
    title: string;
    titleBn: string;
    body?: string;
    bodyBn?: string;
    blocks?: LessonBlock[];
  }[];
  questions: CourseQuestion[];
  quizzes?: CourseQuiz[];
  passedQuizIds?: string[];
  passPercent?: number;
  questionCount?: number;
};
export type Attempt = {
  id: string;
  badge: BadgeType;
  score: number;
  passed: boolean;
  paid: boolean;
  priceBdt: number;
  total?: number;
  quizId?: string | null;
  qualifiesBadge?: boolean;
};

export type BadgeInvoice = {
  reference: string;
  providerName: string;
  badge: BadgeType;
  courseRevision: string;
  amountBdt: number;
  recipient: string;
  supportPhone: string;
  createdAt: string;
  enabled: boolean;
  version: number;
};

// Missing/schema1 version retains the original single final quiz contract.
// Current publications return schema2 ordered groups and a revision token.
export function isModularCourse(
  course: Course,
): course is Course & { schemaVersion: 2 | 3 } {
  return course.schemaVersion === 2 || course.schemaVersion === 3;
}
