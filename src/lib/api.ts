import { BadgeType, ServiceCategory } from "@/data/app-data";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { PrivateDetails } from "./private-details";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "android" ? "http://10.0.2.2:5080" : "http://localhost:5080")
).replace(/\/$/, "");
export type Point = { latitude: number; longitude: number };
export type ProviderProfile = Point & {
  id: string;
  name: string;
  phone: string;
  service: ServiceCategory;
  area: string;
  presentAddress: string | null;
  permanentAddress: string | null;
  workshopAddress: string | null;
  gender: PrivateDetails["gender"] | null;
  dateOfBirth: string | null;
  photoUrl: string | null;
  demoVerified: boolean;
  badges: BadgeType[];
};
export type PublicProvider = {
  id: string;
  name: string;
  phone: string;
  service: ServiceCategory;
  area: string;
  photoUrl: string | null;
  badges: BadgeType[];
};
export type LessonBlock =
  | { type: "heading"; text: string; textBn: string; level: 2 | 3 }
  | { type: "paragraph"; text: string; textBn: string }
  | { type: "list"; items: string[]; itemsBn: string[] }
  | {
    type: "table";
    headers: string[];
    headersBn: string[];
    rows: string[][];
    rowsBn: string[][];
  }
  | {
    type: "image";
    src: string;
    alt: string;
    altBn: string;
    width: number;
    height: number;
  };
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
};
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
export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
  ) {
    super(code);
  }
}
let token: string | null = null;
let sessionVersion = 0;
const listeners = new Set<() => void>();
export function onSessionExpired(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export async function loadToken() {
  if (Platform.OS !== "web")
    token = await SecureStore.getItemAsync("elakar-session");
}
export async function saveToken(value: string | null) {
  if (Platform.OS !== "web") {
    if (value) await SecureStore.setItemAsync("elakar-session", value);
    else await SecureStore.deleteItemAsync("elakar-session");
  }
  token = value;
  sessionVersion++;
}
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const requestSession = sessionVersion;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort);
  if (options.signal?.aborted) controller.abort();
  try {
    const response = await fetch(API_URL + "/api" + path, {
      method: options.method || "GET",
      credentials: Platform.OS === "web" ? "include" : "omit",
      headers: {
        "Content-Type": "application/json",
        "X-Elakar-Client": Platform.OS === "web" ? "web" : "native",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const code =
        payload.code ||
        (response.status === 429 ? "rate_limited" : "service_unavailable");
      if (
        response.status === 401 &&
        code === "session_expired" &&
        requestSession === sessionVersion
      )
        listeners.forEach((listener) => listener());
      throw new ApiError(code, response.status);
    }
    return response.status === 204 ? (undefined as T) : await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("network_error");
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}
export function photoUri(path: string | null) {
  return path ? API_URL + path : undefined;
}
