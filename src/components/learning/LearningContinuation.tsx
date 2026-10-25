import React, { useEffect, useState } from "react";
import { useAuth } from "../../firebase/authContext";
import type { ScreenId } from "../../types/blueprint";
import {
  getCourseProgress,
  getPracticeProgress,
} from "../../firebase/academyService";
import { getDesignWorkspace } from "../../firebase/designService";
import type { DesignWorkspaceState } from "../../data/designs/types";
import { storage } from "../../utils/browserStorage";
import "../../styles/learning-studio.css";
const time = (value: any) =>
  typeof value?.toMillis === "function"
    ? value.toMillis()
    : value?.seconds
      ? value.seconds * 1000
      : Date.parse(value || "") || 0;
export function LearningContinuation({
  onNavigate,
}: {
  onNavigate: (screen: ScreenId) => void;
}) {
  const { user } = useAuth(),
    [learning, setLearning] = useState<{
      label: string;
      target: string;
    } | null>(null),
    [practice, setPractice] = useState<{
      label: string;
      target: string;
    } | null>(null),
    [design, setDesign] = useState<DesignWorkspaceState | null>(null),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    setLearning(null);
    setPractice(null);
    setDesign(null);
    setLoaded(false);
    if (!user) {
      setLoaded(true);
      return;
    }
    Promise.allSettled([
      getCourseProgress(user.uid),
      getPracticeProgress(user.uid),
      getDesignWorkspace(user.uid),
      import("../../data/academy/learningCatalog"),
      import("../../data/academy/practiceCatalog"),
    ]).then(([courses, problems, designs, learningData, practiceData]) => {
      if (!active) return;
      if (
        courses.status === "fulfilled" &&
        learningData.status === "fulfilled"
      ) {
        const latest = Object.values(courses.value).sort(
          (a, b) => time(b.lastOpenedAt) - time(a.lastOpenedAt),
        )[0];
        const course = learningData.value.academyCourses.find(
            (c) => c.id === latest?.courseId,
          ),
          lesson = course?.lessons.find((l) => l.id === latest?.lessonId);
        if (course && lesson)
          setLearning({
            label: `${course.title} · ${lesson.title}`,
            target: `${course.id}:${lesson.id}`,
          });
      }
      if (
        problems.status === "fulfilled" &&
        practiceData.status === "fulfilled"
      ) {
        const latest = Object.values(problems.value).sort(
          (a, b) => time(b.lastOpenedAt) - time(a.lastOpenedAt),
        )[0];
        const p = practiceData.value.practiceProblems.find(
          (p) => p.id === latest?.problemId,
        );
        if (p)
          setPractice({
            label: `${latest.language === "cpp" ? "C++" : latest.language === "c" ? "C" : latest.language || "Practice"} · ${p.title}`,
            target: p.slug,
          });
      }
      if (designs.status === "fulfilled") setDesign(designs.value);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [user?.uid]);
  return (
    <section className="learning-studio studio-panel">
      <span className="studio-kicker">CONTINUE YOUR DEVELOPMENT</span>
      <div className="studio-grid two">
        <div>
          <h2>Continue Learning</h2>
          <p>
            {learning?.label ||
              (loaded
                ? "No recent lesson is available. Choose a learning path."
                : "Loading saved learning…")}
          </p>
          <button
            type="button"
            onClick={() => {
              if (learning)
                storage.setItem("devmentor_academy_target", learning.target);
              onNavigate("learn");
            }}
          >
            Continue learning →
          </button>
        </div>
        <div>
          <h2>Continue Practice</h2>
          <p>
            {practice?.label ||
              "Choose a problem and keep its editor, samples and tutor together."}
          </p>
          <button
            type="button"
            onClick={() => {
              if (practice)
                storage.setItem("devmentor_practice_target", practice.target);
              onNavigate("practice");
            }}
          >
            Continue practice →
          </button>
        </div>
        <div>
          <h2>Continue Designing</h2>
          <p>
            {design?.lastChallenge
              ? design.lastChallenge.replaceAll("-", " ")
              : design?.lastDesign
                ? design.lastDesign.replaceAll("--", " · ").replaceAll("-", " ")
                : "Explore an original concept or begin a design challenge."}
          </p>
          <button
            type="button"
            onClick={() => {
              if (design?.lastChallenge)
                storage.setItem(
                  "devmentor_design_target",
                  `challenge:${design.lastChallenge}`,
                );
              else if (design?.lastDesign)
                storage.setItem(
                  "devmentor_design_target",
                  `design:${design.lastDesign}`,
                );
              onNavigate("uiux_planner");
            }}
          >
            Continue designing →
          </button>
        </div>
        <div>
          <h2>Saved UI Designs</h2>
          <p>
            {design
              ? `${design.savedDesigns.length} saved · ${design.favoriteDesigns.length} favorites`
              : "Saved designs appear when cloud progress is available."}
          </p>
          <button type="button" onClick={() => onNavigate("uiux_planner")}>
            Explore design library →
          </button>
        </div>
      </div>
    </section>
  );
}
