import type { PracticeLanguage } from "../../data/academy/types";
import { nativeStarters } from "../../services/codeExecution";
import React, { useEffect, useState } from "react";
import { practiceHandoffKey } from "../../utils/learningHandoff";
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
  useEffect(() => {
    storage.setItem(
      `${practiceHandoffKey(user?.uid)}:active`,
      JSON.stringify(handoff),
    );
  }, [user?.uid, handoff.lessonTitle]);
  const key = `devmentor_lesson_draft:${user?.uid || "guest"}:${handoff.lessonTitle}:${language}`;
  useEffect(() => {
    const timer = setTimeout(() => storage.setItem(key, code), 500);
    return () => clearTimeout(timer);
  }, [key, code]);
  function changeLanguage(next: PracticeLanguage) {
    storage.setItem(key, code);
    setLanguage(next);
    const nextCode =
      storage.getItem(
        `devmentor_lesson_draft:${user?.uid || "guest"}:${handoff.lessonTitle}:${next}`,
      ) ??
      (next === handoff.language
        ? handoff.code
        : nativeStarters[next as "c" | "cpp"]) ??
      "";
    setCode(nextCode);
    storage.setItem(
      `${practiceHandoffKey(user?.uid)}:active`,
      JSON.stringify({ ...handoff, language: next, code: nextCode }),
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
          Edit this example, add Program Input, and run it with the selected
          compiler. Your changes are saved as a local draft for this account.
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
