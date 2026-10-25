import { collection, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { sanitizeForFirestore } from './serialization';
import { db, isFirebaseConfigured } from './config';
import { recordActivity } from '../utils/activityStore';

export type PracticeStatus = 'unseen' | 'attempted' | 'solved';

export interface PracticeProgressRecord {
  problemId: string;
  status: PracticeStatus;
  bookmarked: boolean;
  attempts: number;
  language?: string;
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
  status: 'Sample Passed' | 'Sample Failed' | 'Not Judged' | 'Accepted' | 'Wrong Answer' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded';
  testsPassed: number;
  testsTotal: number;
  runtimeMs?: number;
}

export interface PracticeSubmissionRecord extends PracticeSubmissionInput {
  id: string;
  submittedAt?: any;
}

export async function getPracticeProgress(userId: string): Promise<Record<string, PracticeProgressRecord>> {
  if (!isFirebaseConfigured || !db) return {};
  const q = query(collection(db, 'practiceProgress'), where('ownerId', '==', userId));
  const snap = await getDocs(q);
  return Object.fromEntries(snap.docs.map((item) => {
    const data = item.data() as any;
    return [data.problemId, { problemId:data.problemId, status:data.status || 'unseen', bookmarked:Boolean(data.bookmarked), attempts:Number(data.attempts || 0), language:data.language, lastOpenedAt:data.lastOpenedAt, solvedAt:data.solvedAt }];
  }));
}

export async function savePracticeProgress(userId: string, record: PracticeProgressRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, 'practiceProgress', `${userId}_${record.problemId}`), sanitizeForFirestore({
    ownerId:userId,
    ...record,
    lastOpenedAt:serverTimestamp(),
    ...(record.status === 'solved' ? { solvedAt:serverTimestamp() } : {}),
    updatedAt:serverTimestamp(),
  }), { merge:true });
  if (record.status === 'solved') recordActivity(userId, { type:'practice', title:'Practice problem solved', detail:record.problemId, screen:'practice', severity:'success' });
}

export async function recordPracticeSubmission(userId: string, input: PracticeSubmissionInput): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = `${userId}_${input.problemId}_${Date.now()}`;
  await setDoc(doc(db, 'practiceSubmissions', id), sanitizeForFirestore({
    ownerId:userId,
    ...input,
    submittedAt:serverTimestamp(),
  }));
}

export async function getPracticeSubmissions(userId: string): Promise<PracticeSubmissionRecord[]> {
  if (!isFirebaseConfigured || !db) return [];
  const q = query(collection(db, 'practiceSubmissions'), where('ownerId', '==', userId));
  const snap = await getDocs(q);
  return snap.docs.map((item) => {
    const data = item.data() as any;
    return {
      id:item.id,
      problemId:String(data.problemId || ''),
      language:String(data.language || ''),
      sourceCode:String(data.sourceCode || ''),
      status:data.status || 'Not Judged',
      testsPassed:Number(data.testsPassed || 0),
      testsTotal:Number(data.testsTotal || 0),
      runtimeMs:data.runtimeMs == null ? undefined : Number(data.runtimeMs),
      submittedAt:data.submittedAt,
    };
  });
}

export async function getCourseProgress(userId: string): Promise<Record<string, CourseProgressRecord>> {
  if (!isFirebaseConfigured || !db) return {};
  const q = query(collection(db, 'courseProgress'), where('ownerId', '==', userId));
  const snap = await getDocs(q);
  return Object.fromEntries(snap.docs.map((item) => {
    const data = item.data() as any;
    return [`${data.courseId}:${data.lessonId}`, { courseId:data.courseId, lessonId:data.lessonId, completed:Boolean(data.completed), quizScore:data.quizScore, attempts:Number(data.attempts || 0), lastOpenedAt:data.lastOpenedAt, completedAt:data.completedAt }];
  }));
}

export async function saveCourseProgress(userId: string, record: CourseProgressRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, 'courseProgress', `${userId}_${record.courseId}_${record.lessonId}`), sanitizeForFirestore({
    ownerId:userId,
    ...record,
    lastOpenedAt:serverTimestamp(),
    ...(record.completed ? { completedAt:serverTimestamp() } : {}),
    updatedAt:serverTimestamp(),
  }), { merge:true });
  if (record.completed) recordActivity(userId, { type:'learning', title:'Lesson completed', detail:`${record.courseId} · ${record.lessonId}`, screen:'learn', severity:'success' });
}
