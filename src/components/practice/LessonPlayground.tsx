import type { PracticeLanguage } from "../../data/academy/types";
import { nativeStarters } from "../../services/codeExecution";
import React, { useEffect, useState } from "react";
import type { PracticeHandoff } from "../../utils/learningHandoff";
import { PracticeCodingWorkspace } from "./PracticeCodingWorkspace";
import { useAuth } from "../../firebase/authContext";
import { storage } from "../../utils/browserStorage";
export function LessonPlayground({
  handoff,
  onBack,
}: {
  handoff: PracticeHandoff;
  onBack: () => void;
}) {
  const { user } = useAuth(),
    [language, setLanguage] = useState(handoff.language),
    [code, setCode] = useState(
      () =>
        storage.getItem(
          `devmentor_lesson_draft:${user?.uid || "guest"}:${handoff.lessonTitle}:${handoff.language}`,
        ) ??
        handoff.code ??
        "",
    ),
    [notice, setNotice] = useState("");
  const key = `devmentor_lesson_draft:${user?.uid || "guest"}:${handoff.lessonTitle}:${language}`;
  useEffect(() => {
    const timer = setTimeout(() => storage.setItem(key, code), 500);
    return () => clearTimeout(timer);
  }, [key, code]);
  function changeLanguage(next: PracticeLanguage) {
    storage.setItem(key, code);
    setLanguage(next);
    setCode(
      storage.getItem(
        `devmentor_lesson_draft:${user?.uid || "guest"}:${handoff.lessonTitle}:${next}`,
      ) ??
        (next === handoff.language
          ? handoff.code
          : nativeStarters[next as "c" | "cpp"]) ??
        "",
    );
  }
  return (
    <div className="learning-studio">
      <button type="button" onClick={onBack}>
        ← Back to practice bank
      </button>
      <header className="studio-panel">
        <span className="studio-kicker">TRY IT YOURSELF</span>
        <h1>{handoff.lessonTitle || "Native code playground"}</h1>
        <p>
          Your lesson example is editable here. A local draft can be saved;
          execution is requested only through the separate sandbox boundary.
        </p>
      </header>
      {notice && <p role="status">{notice}</p>}
      <PracticeCodingWorkspace
        code={code}
        onCode={setCode}
        language={language}
        onLanguage={changeLanguage}
        currentLesson={handoff.lessonTitle}
        initialStdin={handoff.stdin}
        onSave={() =>
          setNotice(
            storage.setItem(key, code)
              ? "Lesson draft saved for this account on this browser."
              : "Browser storage unavailable; copy your code before leaving.",
          )
        }
      />
    </div>
  );
}
