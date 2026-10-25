import React, { useState } from "react";
import type {
  AcademyCourse,
  AcademyLesson,
  PracticeLanguage,
} from "../../data/academy/types";
import type { ScreenId } from "../../types/blueprint";
import { ContextualTutor } from "./ContextualTutor";
import { useAuth } from "../../firebase/authContext";
import { storage } from "../../utils/browserStorage";
import { practiceHandoffKey } from "../../utils/learningHandoff";
import {
  practiceTopics,
  practiceProblems,
} from "../../data/academy/practiceCatalog";
import "../../styles/learning-studio.css";
const languageFor = (
  course: AcademyCourse,
  lesson: AcademyLesson,
): PracticeLanguage =>
  lesson.language ||
  ({
    python: "python",
    typescript: "typescript",
    javascript: "javascript",
    cpp: "cpp",
    c: "c",
    "sql-databases": "sql",
  }[course.id] as PracticeLanguage) ||
  "javascript";
export function CourseSources({ course }: { course: AcademyCourse }) {
  const refs = [
    ...new Map(
      course.lessons.flatMap((l) => l.references).map((r) => [r.url, r]),
    ).values(),
  ];
  return (
    <details className="studio-panel">
      <summary>Sources & Attribution</summary>
      {course.sources ? (
        course.sources.map((r) => (
          <article key={r.resourceTitle}>
            <h3>
              <a href={r.sourceUrl} target="_blank" rel="noreferrer">
                {r.resourceTitle}
              </a>
            </h3>
            <p>
              {r.author} · {r.language} · {r.topic}
            </p>
            <p>{r.description}</p>
            <a href={r.licenseUrl} target="_blank" rel="noreferrer">
              {r.license}
            </a>
          </article>
        ))
      ) : (
        <>
          <p>
            Existing DevMentor explanations and exercises reference the
            following external resources. Links do not grant redistribution
            rights; source material is not embedded or republished here.
          </p>
          {refs.map((r) => (
            <p key={r.url}>
              <a href={r.url} target="_blank" rel="noreferrer">
                {r.label}
              </a>{" "}
              · external reference
            </p>
          ))}
        </>
      )}
    </details>
  );
}
export function CourseModules({
  course,
  onOpen,
}: {
  course: AcademyCourse;
  onOpen: (lesson: AcademyLesson) => void;
}) {
  if (!course.modules) return null;
  return (
    <section className="learning-studio studio-panel">
      <h2>{course.modules.length} learning modules</h2>
      <div className="course-modules">
        {course.modules.map((module, i) => (
          <button
            type="button"
            key={module.id}
            onClick={() => {
              const lesson = course.lessons.find(
                (l) => l.moduleId === module.id,
              );
              if (lesson) onOpen(lesson);
            }}
          >
            <strong>
              {i + 1}. {module.title}
            </strong>
            <span>{module.topics.join(" · ")}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
export function LessonConnections({
  course,
  lesson,
  onNavigate,
}: {
  course: AcademyCourse;
  lesson: AcademyLesson;
  onNavigate: (screen: ScreenId) => void;
}) {
  const { user } = useAuth(),
    [tutor, setTutor] = useState(false),
    language = languageFor(course, lesson);
  const topicAliases: Record<string, string> = {
    "Smart Pointers": "Pointers",
    "Exception Handling": "Functions",
    Templates: "Functions",
    "Modern C++": "STL",
    "File Handling": "Structures",
    Preprocessor: "Basics",
  };
  const availableTopics = [
    ...new Set(
      practiceProblems
        .filter((p) => p.supportedLanguages.includes(language))
        .flatMap((p) => p.topics),
    ),
  ];
  const normalize = (text: string) => text.toLowerCase().replace(/s$/, "");
  const defaultTopic =
    availableTopics.find(
      (t) => normalize(t) === normalize(lesson.practiceTopic || ""),
    ) ||
    topicAliases[lesson.practiceTopic || ""] ||
    availableTopics.find((t) =>
      lesson.whatYouLearn.some((w) => normalize(w) === normalize(t)),
    ) ||
    "All";
  function practice(mode: "filter" | "playground", topic = defaultTopic) {
    storage.setItem(
      practiceHandoffKey(user?.uid),
      JSON.stringify({
        mode,
        language,
        topic,
        lessonTitle: `${course.title}: ${lesson.title}`,
        code: lesson.code,
        stdin: lesson.sampleInput || "",
      }),
    );
    onNavigate("practice");
  }
  const topics = [
    ...new Set(
      lesson.whatYouLearn.flatMap((topic) =>
        availableTopics.filter((t) => normalize(t) === normalize(topic)),
      ),
    ),
  ];
  return (
    <section className="learning-studio">
      <div className="studio-panel">
        <h2>Learn → Practice → Ask AI</h2>
        <div className="studio-actions">
          <button type="button" onClick={() => practice("playground")}>
            Try It Yourself in the editor
          </button>
          <button type="button" onClick={() => practice("filter")}>
            Practice This Topic
          </button>
          <button type="button" onClick={() => setTutor(!tutor)}>
            Ask DevMentor AI
          </button>
        </div>
        {!!topics.length && (
          <div className="studio-actions">
            {topics.slice(0, 8).map((topic) => (
              <button
                type="button"
                key={topic}
                onClick={() => practice("filter", topic)}
              >
                Practice {topic}
              </button>
            ))}
          </div>
        )}
      </div>
      {lesson.importantNotes && (
        <div className="studio-panel">
          <h2>Important notes & real-world use</h2>
          <ul>
            {lesson.importantNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <p>{lesson.realWorldUseCase}</p>
        </div>
      )}
      {lesson.interviewQuestions && (
        <div className="studio-panel">
          <h2>Interview questions</h2>
          <ol>
            {lesson.interviewQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </div>
      )}
      <CourseSources course={course} />
      {tutor && (
        <ContextualTutor
          scope={`lesson:${course.id}:${lesson.id}`}
          title="Lesson tutor"
          context={{
            course: course.title,
            currentLesson: lesson.title,
            language,
            concept: lesson.simpleExplanation,
            code: lesson.code,
            expectedOutput: lesson.expectedOutput,
            topic: lesson.whatYouLearn,
          }}
          onClose={() => setTutor(false)}
        />
      )}
    </section>
  );
}
