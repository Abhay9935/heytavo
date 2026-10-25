import { solvedProblemIdsForLanguage } from "../../utils/practiceProgress";
import React, { useEffect, useState } from "react";
import {
  getPracticeProgress,
  getPracticeSubmissions,
  type CourseProgressRecord,
} from "../../firebase/academyService";
import { useAuth } from "../../firebase/authContext";
import { practiceProblems } from "../../data/academy/practiceCatalog";
import type { AcademyCourse } from "../../data/academy/types";
const millis = (v: any) =>
  typeof v?.toMillis === "function"
    ? v.toMillis()
    : v?.seconds
      ? v.seconds * 1000
      : Date.parse(v || "") || 0;
export function CoursePracticeStats({
  course,
  progress,
}: {
  course: AcademyCourse;
  progress: Record<string, CourseProgressRecord>;
}) {
  const { user } = useAuth(),
    [counts, setCounts] = useState({ easy: 0, medium: 0, hard: 0, streak: 0 }),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    setLoaded(false);
    if (!user) return;
    Promise.all([
      getPracticeProgress(user.uid),
      getPracticeSubmissions(user.uid),
    ])
      .then(([records, submissions]) => {
        if (!active) return;
        const solved = solvedProblemIdsForLanguage(
          Object.values(records),
          submissions,
          course.id,
        );
        const dates = new Set(
          submissions
            .filter((s) => s.language === course.id)
            .map((s) => {
              const t = millis(s.submittedAt);
              return t ? new Date(t).toLocaleDateString("en-CA") : "";
            }),
        );
        Object.values(progress)
          .filter((p) => p.courseId === course.id && p.completed)
          .forEach((p) => {
            const t = millis(p.completedAt);
            if (t) dates.add(new Date(t).toLocaleDateString("en-CA"));
          });
        const day = new Date();
        if (!dates.has(day.toLocaleDateString("en-CA")))
          day.setDate(day.getDate() - 1);
        let streak = 0;
        while (dates.has(day.toLocaleDateString("en-CA"))) {
          streak++;
          day.setDate(day.getDate() - 1);
        }
        const n = (d: string) =>
          [...solved].filter(
            (id) => practiceProblems.find((p) => p.id === id)?.difficulty === d,
          ).length;
        setCounts({
          easy: n("Easy"),
          medium: n("Medium"),
          hard: n("Hard"),
          streak,
        });
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid, course.id, progress]);
  if (!["c", "cpp"].includes(course.id)) return null;
  const latest = Object.values(progress)
      .filter((p) => p.courseId === course.id)
      .sort((a, b) => millis(b.lastOpenedAt) - millis(a.lastOpenedAt))[0],
    lesson = course.lessons.find((l) => l.id === latest?.lessonId);
  return (
    <section className="learning-studio studio-panel">
      <h2>Your course and practice progress</h2>
      <div className="studio-stats">
        {[
          [
            counts.easy + counts.medium + counts.hard,
            "Judged questions solved",
          ],
          [counts.easy, "Easy"],
          [counts.medium, "Medium"],
          [counts.hard, "Hard"],
          [counts.streak, "Activity streak"],
        ].map(([value, label]) => (
          <div key={label}>
            <strong>{loaded ? value : "—"}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <p className="studio-note">
        Last lesson: {lesson?.title || "Not started"}. Sample-only runs do not
        count as judged solutions. Counts require available account progress.
      </p>
    </section>
  );
}
