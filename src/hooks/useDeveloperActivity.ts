import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../firebase/authContext';
import {
  getCourseProgress,
  getPracticeProgress,
  getPracticeSubmissions,
  type CourseProgressRecord,
  type PracticeProgressRecord,
  type PracticeSubmissionRecord,
} from '../firebase/academyService';
import type { Project } from '../types/blueprint';
import { readRepositoryReport } from '../utils/repositoryStorage';

export function timestampToDate(value: any): Date | null {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function useDeveloperActivity(projects: Project[]) {
  const { user } = useAuth();
  const [practiceProgress, setPracticeProgress] = useState<Record<string, PracticeProgressRecord>>({});
  const [courseProgress, setCourseProgress] = useState<Record<string, CourseProgressRecord>>({});
  const [submissions, setSubmissions] = useState<PracticeSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user?.uid) {
        if (active) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [practice, courses, attempts] = await Promise.all([
          getPracticeProgress(user.uid),
          getCourseProgress(user.uid),
          getPracticeSubmissions(user.uid),
        ]);
        if (!active) return;
        setPracticeProgress(practice);
        setCourseProgress(courses);
        setSubmissions(attempts);
      } catch (error) {
        console.error('Failed to load developer activity:', error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user?.uid]);

  const stats = useMemo(() => {
    const completedLessons = Object.values(courseProgress).filter((item) => item.completed).length;
    const attemptedProblems = Object.values(practiceProgress).filter((item) => item.status === 'attempted' || item.status === 'solved').length;
    const solvedProblems = Object.values(practiceProgress).filter((item) => item.status === 'solved').length;
    const bookmarkedProblems = Object.values(practiceProgress).filter((item) => item.bookmarked).length;
    const totalRoadmapTasks = projects.reduce((sum, project) => sum + project.blueprint.roadmap.flatMap((phase) => phase.tasks).length, 0);
    const completedRoadmapTasks = projects.reduce((sum, project) => sum + project.blueprint.roadmap.flatMap((phase) => phase.tasks).filter((task) => task.completed).length, 0);
    const roadmapPercent = totalRoadmapTasks ? Math.round((completedRoadmapTasks / totalRoadmapTasks) * 100) : 0;
    const samplePassed = submissions.filter((item) => item.status === 'Sample Passed').length;
    return { completedLessons, attemptedProblems, solvedProblems, bookmarkedProblems, totalRoadmapTasks, completedRoadmapTasks, roadmapPercent, samplePassed };
  }, [courseProgress, practiceProgress, projects, submissions]);

  return {
    user,
    loading,
    practiceProgress,
    courseProgress,
    submissions,
    repositoryReport: readRepositoryReport(user?.uid, projects.length === 1 ? projects[0].id : undefined),
    stats,
  };
}
