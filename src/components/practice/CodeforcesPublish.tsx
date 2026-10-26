import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../firebase/authContext";
import { Modal } from "../ui/Modal";
import { storage } from "../../utils/browserStorage";
import { copyTextSafely } from "../../utils/copyText";
import {
  integrationRequest,
  codeforcesLanguage,
  codeforcesLinks,
  matchCodeforcesSubmissions,
  type CodeforcesMapping,
  type CompetitiveProblem,
  type CompetitiveSubmission,
  type CompetitivePlatformAdapter,
} from "../../services/practiceIntegrations";
import type {
  PracticeLanguage,
  PracticeProblem,
} from "../../data/academy/types";
const verdictLabel = (v: string) =>
  ({
    OK: "Accepted",
    TESTING: "Testing",
    WRONG_ANSWER: "Wrong Answer",
    COMPILATION_ERROR: "Compilation Error",
    RUNTIME_ERROR: "Runtime Error",
    TIME_LIMIT_EXCEEDED: "Time Limit Exceeded",
    MEMORY_LIMIT_EXCEEDED: "Memory Limit Exceeded",
    IDLENESS_LIMIT_EXCEEDED: "Idleness Limit Exceeded",
    PRESENTATION_ERROR: "Presentation Error",
    SKIPPED: "Skipped",
  })[v] || v;
export function CodeforcesPublish({
  source,
  language,
  problem,
  onClose,
}: {
  source: string;
  language: PracticeLanguage;
  problem?: PracticeProblem;
  onClose: () => void;
}) {
  const { user } = useAuth(),
    key = `devmentor_codeforces:${user?.uid || "guest"}`,
    mappingKey = `${key}:${problem?.id || "playground"}`;
  const [handle, setHandle] = useState(() => storage.getItem(key) || ""),
    [profile, setProfile] = useState<{
      handle: string;
      rating: number | null;
      rank: string;
      url: string;
    }>(),
    [contest, setContest] = useState(
      String(problem?.competitive?.contestId || ""),
    ),
    [index, setIndex] = useState(problem?.competitive?.problemIndex || ""),
    [linked, setLinked] = useState<CompetitiveProblem>(),
    [submissions, setSubmissions] = useState<CompetitiveSubmission[]>([]),
    [after, setAfter] = useState(0),
    [copied, setCopied] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [checked, setChecked] = useState(false);
  const mounted = useRef(true),
    locked = useRef(false),
    family = codeforcesLanguage(language);
  useEffect(() => {
    mounted.current = true;
    try {
      const saved = JSON.parse(storage.getItem(mappingKey) || "null");
      if (saved?.mapping && saved?.name) {
        codeforcesLinks(saved.mapping);
        setContest(String(saved.mapping.contestId));
        setIndex(saved.mapping.problemIndex);
      }
    } catch {}
    return () => {
      mounted.current = false;
    };
  }, [mappingKey]);
  async function task(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error ? cause.message : "Codeforces is unavailable.",
        );
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const adapter: CompetitivePlatformAdapter = {
    supportsSubmission: false,
    getProblem: (mapping) =>
      integrationRequest(user, "codeforces/problem", { mapping }),
    getSubmissions: async (handle) =>
      (
        await integrationRequest<{ submissions: CompetitiveSubmission[] }>(
          user,
          "codeforces/submissions",
          { handle },
        )
      ).submissions,
  };
  const matches =
    linked && after
      ? matchCodeforcesSubmissions(submissions, linked.mapping, language, after)
      : [];
  return (
    <Modal label="Submit to Codeforces" busy={busy} onClose={onClose}>
      <div className="publish-form">
        <h2 className="text-lg font-semibold text-white">
          Codeforces practice
        </h2>
        <p>
          Submit using the official Codeforces website. DevMentor copies your
          source and reads public results; it cannot submit automatically.
        </p>
        {error && (
          <p className="studio-error" role="alert">
            {error}
          </p>
        )}
        {busy && <p role="status">Reading Codeforces public data…</p>}
        <label className="studio-field">
          Public Codeforces handle
          <input
            aria-label="Codeforces handle"
            value={handle}
            maxLength={24}
            disabled={busy}
            onChange={(e) => {
              setHandle(e.target.value.trim());
              setProfile(undefined);
              setSubmissions([]);
            }}
            placeholder="tourist"
          />
        </label>
        <button
          type="button"
          disabled={busy || !handle}
          onClick={() =>
            void task(async () => {
              const p = await integrationRequest<typeof profile>(
                user,
                "codeforces/profile",
                { handle },
              );
              if (mounted.current && p) {
                setProfile(p);
                setHandle(p.handle);
                storage.setItem(key, p.handle);
              }
            })
          }
        >
          Link public profile
        </button>
        {profile && (
          <p>
            <a href={profile.url} target="_blank" rel="noopener noreferrer">
              {profile.handle}
            </a>{" "}
            · {profile.rank} · Rating {profile.rating ?? "unrated"}
          </p>
        )}
        <p className="studio-note">
          A public handle does not verify account ownership. External results
          are shown separately and never mark a DevMentor problem solved.
        </p>
        <label className="studio-field">
          Codeforces contest ID
          <input
            aria-label="Codeforces contest ID"
            inputMode="numeric"
            value={contest}
            maxLength={6}
            disabled={busy}
            onChange={(e) => {
              setContest(e.target.value);
              setLinked(undefined);
              setAfter(0);
            }}
            placeholder="4"
          />
        </label>
        <label className="studio-field">
          Problem index
          <input
            aria-label="Codeforces problem index"
            value={index}
            maxLength={2}
            disabled={busy}
            onChange={(e) => {
              setIndex(e.target.value.toUpperCase());
              setLinked(undefined);
              setAfter(0);
            }}
            placeholder="A"
          />
        </label>
        <button
          type="button"
          disabled={busy || !contest || !index}
          onClick={() =>
            void task(async () => {
              const mapping: CodeforcesMapping = {
                platform: "codeforces",
                contestId: Number(contest),
                problemIndex: index,
              };
              codeforcesLinks(mapping);
              const p = await adapter.getProblem(mapping);
              if (mounted.current) {
                setLinked(p);
                setAfter(0);
                setSubmissions([]);
                setCopied(false);
                storage.setItem(mappingKey, JSON.stringify(p));
              }
            })
          }
        >
          Verify problem on Codeforces
        </button>
        {linked && (
          <>
            <div className="integration-note">
              <strong>
                {linked.mapping.contestId}
                {linked.mapping.problemIndex} · {linked.name}
              </strong>
              <p>
                {linked.contestName}
                {linked.rating ? ` · Rating ${linked.rating}` : ""}
              </p>
              <a href={linked.url} target="_blank" rel="noopener noreferrer">
                View on Codeforces
              </a>
              <p>
                Confirm your source solves this official problem. Linking a
                destination does not establish that it is equivalent to “
                {problem?.title || "your playground"}”.
              </p>
            </div>
            <p>
              Choose <strong>{family?.label || "a supported language"}</strong>{" "}
              in the official form. Language versions and names can change.
            </p>
            {!family && (
              <p role="alert">
                This editor language has no supported Codeforces mapping. Select
                a compatible language before submitting.
              </p>
            )}
            <button
              type="button"
              disabled={busy || !family || !source.trim()}
              onClick={() =>
                void task(async () => {
                  // Open synchronously in the click gesture; close on clipboard failure.
                  const tab = window.open("about:blank", "_blank");
                  if (tab) tab.opener = null;
                  const ok = await copyTextSafely(source);
                  if (!ok) {
                    tab?.close();
                    throw new Error(
                      "Clipboard access failed. Your source is preserved. Copy it manually, then use Open Codeforces.",
                    );
                  }
                  setCopied(true);
                  setAfter(Math.floor(Date.now() / 1000));
                  setChecked(false);
                  setSubmissions([]);
                  if (tab)
                    tab.location.href = codeforcesLinks(linked.mapping).submit;
                  else
                    setError(
                      "Your solution was copied, but the browser blocked the new tab. Use Open Codeforces below.",
                    );
                })
              }
            >
              Submit to Codeforces
            </button>
            {copied && (
              <p role="status">
                Your solution has been copied. Select the matching language,
                paste your solution, and submit in the official Codeforces form.
                No submission has been confirmed yet.
              </p>
            )}
            <a
              href={codeforcesLinks(linked.mapping).submit}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Codeforces
            </a>
            <button
              type="button"
              disabled={busy || !profile}
              onClick={() =>
                void task(async () => {
                  const recent = await adapter.getSubmissions(profile!.handle);
                  if (mounted.current) {
                    setSubmissions(recent);
                    setChecked(true);
                  }
                })
              }
            >
              Check Codeforces Result
            </button>
            {checked && (
              <>
                <h3>Codeforces results · {profile?.handle}</h3>
                <p className="studio-note">
                  Public data may be cached for 20 seconds. Showing up to 100
                  recent submissions.{" "}
                  {
                    new Set(
                      submissions
                        .filter((s) => s.verdict === "OK")
                        .map((s) => `${s.contestId}${s.problemIndex}`),
                    ).size
                  }{" "}
                  distinct accepted problems in this recent window.
                </p>
                {after && (
                  <p>
                    {matches.length === 1
                      ? "One recent submission matches the handle, problem, language family and submission window. Source identity and ownership are not verified."
                      : matches.length > 1
                        ? "Several submissions match. No automatic match was claimed."
                        : "No recent submission matches this assisted attempt yet."}
                  </p>
                )}
                {submissions
                  .filter(
                    (s) =>
                      s.contestId === linked.mapping.contestId &&
                      s.problemIndex === linked.mapping.problemIndex,
                  )
                  .map((s) => (
                    <article className="integration-note" key={s.id}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        View Codeforces submission #{s.id}
                      </a>
                      <p>
                        {s.contestId}
                        {s.problemIndex} · {s.programmingLanguage} ·{" "}
                        <strong>{verdictLabel(s.verdict)}</strong>
                      </p>
                      <p>
                        {s.timeConsumedMillis} ms ·{" "}
                        {Math.round(s.memoryConsumedBytes / 1024)} KB ·{" "}
                        {new Date(
                          s.creationTimeSeconds * 1000,
                        ).toLocaleString()}
                      </p>
                    </article>
                  ))}
                {!submissions.some(
                  (s) =>
                    s.contestId === linked.mapping.contestId &&
                    s.problemIndex === linked.mapping.problemIndex,
                ) && (
                  <p>
                    No submission for this problem was found in the recent
                    window.
                  </p>
                )}
              </>
            )}
          </>
        )}
        <button type="button" disabled={busy} onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
