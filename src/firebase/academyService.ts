import { nextNativePracticeProgress } from "../utils/practiceProgress";
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  increment,
  arrayUnion,
  documentId,
} from "firebase/firestore";
import { sanitizeForFirestore } from "./serialization";
import { db, isFirebaseConfigured } from "./config";
import { recordActivity } from "../utils/activityStore";

export type PracticeStatus = "unseen" | "attempted" | "solved";

export interface PracticeProgressRecord {
  problemId: string;
  status: PracticeStatus;
  bookmarked: boolean;
  attempts: number;
  language?: string;
  solvedLanguages?: string[];
  lastOpenedAt?: any;
  solvedAt?: any;
}

export interface CourseProgressRecord {
  courseId: string;
  lessonId: string;
  completed: boolean;
  quizScore?: number;
  attempts: number;
  lastOpenedAt?: any;
  completedAt?: any;
}

export interface PracticeSubmissionInput {
  problemId: string;
  language: string;
  sourceCode: string;
  status:
    | "Sample Passed"
    | "Sample Failed"
    | "Not Judged"
    | "Accepted"
    | "Wrong Answer"
    | "Compilation Error"
    | "Runtime Error"
    | "Time Limit Exceeded"
    | "Memory Limit Exceeded"
    | "Output Limit Exceeded";
  testsPassed: number;
  testsTotal: number;
  runtimeMs?: number;
}

export interface PracticeSubmissionRecord extends PracticeSubmissionInput {
  id: string;
  submittedAt?: any;
}

export async function getPracticeProgress(
  userId: string,
): Promise<Record<string, PracticeProgressRecord>> {
  if (!isFirebaseConfigured || !db) return {};
  const q = query(
    collection(db, "practiceProgress"),
    where("ownerId", "==", userId),
  );
  const snap = await getDocs(q);
  return Object.fromEntries(
    snap.docs.map((item) => {
      const data = item.data() as any;
      return [
        data.problemId,
        {
          problemId: data.problemId,
          status:
            data.status === "solved"
              ? "solved"
              : Number(data.attempts) > 0
                ? "attempted"
                : data.status || "unseen",
          bookmarked: Boolean(data.bookmarked),
          attempts: Number(data.attempts || 0),
          language: data.language,
          solvedLanguages: Array.isArray(data.solvedLanguages)
            ? data.solvedLanguages
                .filter((l: unknown) => typeof l === "string")
                .slice(0, 7)
            : undefined,
          lastOpenedAt: data.lastOpenedAt,
          solvedAt: data.solvedAt,
        },
      ];
    }),
  );
}

export async function savePracticeProgress(
  userId: string,
  record: PracticeProgressRecord,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, "practiceProgress", `${userId}_${record.problemId}`),
    sanitizeForFirestore({
      ownerId: userId,
      ...record,
      lastOpenedAt: serverTimestamp(),
      ...(record.status === "solved" ? { solvedAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    { merge: true },
  );
  if (record.status === "solved")
    recordActivity(userId, {
      type: "practice",
      title: "Practice problem solved",
      detail: record.problemId,
      screen: "practice",
      severity: "success",
    });
}

export async function recordPracticeSubmission(
  userId: string,
  input: PracticeSubmissionInput,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = `${userId}_${input.problemId}_${Date.now()}`;
  await setDoc(
    doc(db, "practiceSubmissions", id),
    sanitizeForFirestore({
      ownerId: userId,
      ...input,
      submittedAt: serverTimestamp(),
    }),
  );
}

export async function getPracticeSubmissions(
  userId: string,
): Promise<PracticeSubmissionRecord[]> {
  if (!isFirebaseConfigured || !db) return [];
  const q = query(
    collection(db, "practiceSubmissions"),
    where("ownerId", "==", userId),
  );
  const snap = await getDocs(q);
  return snap.docs.map((item) => {
    const data = item.data() as any;
    return {
      id: item.id,
      problemId: String(data.problemId || ""),
      language: String(data.language || ""),
      sourceCode: String(data.sourceCode || ""),
      status: data.status || "Not Judged",
      testsPassed: Number(data.testsPassed || 0),
      testsTotal: Number(data.testsTotal || 0),
      runtimeMs: data.runtimeMs == null ? undefined : Number(data.runtimeMs),
      submittedAt: data.submittedAt,
    };
  });
}

export async function getCourseProgress(
  userId: string,
): Promise<Record<string, CourseProgressRecord>> {
  if (!isFirebaseConfigured || !db) return {};
  const q = query(
    collection(db, "courseProgress"),
    where("ownerId", "==", userId),
  );
  const snap = await getDocs(q);
  return Object.fromEntries(
    snap.docs.map((item) => {
      const data = item.data() as any;
      return [
        `${data.courseId}:${data.lessonId}`,
        {
          courseId: data.courseId,
          lessonId: data.lessonId,
          completed: Boolean(data.completed),
          quizScore: data.quizScore,
          attempts: Number(data.attempts || 0),
          lastOpenedAt: data.lastOpenedAt,
          completedAt: data.completedAt,
        },
      ];
    }),
  );
}

export async function saveCourseProgress(
  userId: string,
  record: CourseProgressRecord,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(
      db,
      "courseProgress",
      `${userId}_${record.courseId}_${record.lessonId}`,
    ),
    sanitizeForFirestore({
      ownerId: userId,
      ...record,
      lastOpenedAt: serverTimestamp(),
      ...(record.completed ? { completedAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    { merge: true },
  );
  if (record.completed)
    recordActivity(userId, {
      type: "learning",
      title: "Lesson completed",
      detail: `${record.courseId} · ${record.lessonId}`,
      screen: "learn",
      severity: "success",
    });
}

/** Query the owned collection rather than directly reading a possibly absent
 * document: existing rules deny missing-document gets. Atomic transforms keep
 * concurrent attempts/language completions without changing those rules. */
export async function recordNativePracticeResult(
  userId: string,
  problemId: string,
  language: "c" | "cpp",
  accepted: boolean,
): Promise<PracticeProgressRecord> {
  if (!isFirebaseConfigured || !db)
    throw new Error("Practice cloud storage is unavailable.");
  const ref = doc(db, "practiceProgress", `${userId}_${problemId}`);
  const owned = query(
    collection(db, "practiceProgress"),
    where("ownerId", "==", userId),
    where(documentId(), "==", ref.id),
  );
  const before = await getDocs(owned);
  const previous = before.empty
    ? undefined
    : (before.docs[0].data() as PracticeProgressRecord);
  const next = nextNativePracticeProgress(
    previous,
    problemId,
    language,
    accepted,
  );
  await setDoc(
    ref,
    sanitizeForFirestore({
      ownerId: userId,
      problemId,
      language,
      attempts: increment(1),
      lastOpenedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(next.solvedLanguages?.length
        ? { solvedLanguages: arrayUnion(...next.solvedLanguages) }
        : {}),
      ...(accepted ? { status: "solved", solvedAt: serverTimestamp() } : {}),
    }),
    { merge: true },
  );
  const after = await getDocs(owned);
  if (after.empty) throw new Error("Practice progress could not be confirmed.");
  const data = after.docs[0].data();
  return {
    problemId,
    status:
      data.status === "solved"
        ? "solved"
        : Number(data.attempts) > 0
          ? "attempted"
          : "unseen",
    bookmarked: Boolean(data.bookmarked),
    attempts: Number(data.attempts || 0),
    language: data.language,
    solvedLanguages: data.solvedLanguages,
    lastOpenedAt: data.lastOpenedAt,
    solvedAt: data.solvedAt,
  };
}
