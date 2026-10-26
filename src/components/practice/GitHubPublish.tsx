import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../firebase/authContext";
import { Modal } from "../ui/Modal";
import {
  integrationRequest,
  IntegrationError,
  solutionPath,
  type GitHubConnection,
  type GitHubRepository,
  type GitHubTarget,
} from "../../services/practiceIntegrations";
import type {
  PracticeLanguage,
  PracticeProblem,
} from "../../data/academy/types";
export function GitHubPublish({
  source,
  language,
  problem,
  accepted,
  onClose,
}: {
  source: string;
  language: PracticeLanguage;
  problem?: PracticeProblem;
  accepted: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth(),
    [connection, setConnection] = useState<GitHubConnection>(),
    [repos, setRepos] = useState<GitHubRepository[]>([]),
    [branches, setBranches] = useState<string[]>([]),
    [target, setTarget] = useState<GitHubTarget>({
      repository: "",
      branch: "main",
      path: solutionPath(problem?.slug || "playground", language),
      message: `solve: ${problem?.title || "Practice solution"}`.slice(0, 300),
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [review, setReview] = useState<{ sha: string | null }>(),
    [conflict, setConflict] = useState<"replace" | "version">(),
    [protectedBranch, setProtectedBranch] = useState(false),
    [outcome, setOutcome] = useState<{
      fileUrl?: string;
      prUrl?: string;
      prError?: boolean;
      path: string;
      branch: string;
    }>();
  const mounted = useRef(true),
    locked = useRef(false),
    generation = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
    };
  }, []);
  async function task(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (cause) {
      if (mounted.current) {
        setError(
          cause instanceof Error
            ? cause.message
            : "GitHub is unavailable. Your code is preserved.",
        );
        if (cause instanceof IntegrationError) {
          if (cause.reason === "protected_branch") setProtectedBranch(true);
          if (cause.reason === "file_conflict") {
            setReview(undefined);
            setConflict(undefined);
          }
        }
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function load() {
    await task(async () => {
      const status = await integrationRequest<GitHubConnection>(
        user,
        "github/status",
      );
      if (!mounted.current) return;
      setConnection(status);
      if (status.connected) {
        const data = await integrationRequest<{
          repositories: GitHubRepository[];
        }>(user, "github/repositories");
        if (mounted.current) setRepos(data.repositories);
      }
    });
  }
  useEffect(() => {
    void load();
  }, [user?.uid]);
  async function chooseRepo(repository: string) {
    const version = ++generation.current,
      repo = repos.find((r) => r.fullName === repository);
    setTarget((t) => ({
      ...t,
      repository,
      branch: repo?.defaultBranch || "main",
    }));
    setReview(undefined);
    setBranches([]);
    setError("");
    if (!repository) return;
    await task(async () => {
      const data = await integrationRequest<{ branches: string[] }>(
        user,
        "github/branches",
        { repository },
      );
      if (mounted.current && generation.current === version)
        setBranches(data.branches);
    });
  }
  function update(key: keyof GitHubTarget, value: string) {
    setTarget((t) => ({ ...t, [key]: value }));
    setReview(undefined);
    setConflict(undefined);
    setProtectedBranch(false);
  }
  async function push(createPr = false) {
    await task(async () => {
      const result = await integrationRequest<typeof outcome>(
        user,
        "github/push",
        {
          ...target,
          source,
          expectedSha: review?.sha || null,
          conflict,
          createPr,
        },
      );
      if (mounted.current) setOutcome(result);
    });
  }
  return (
    <Modal label="Push solution to GitHub" busy={busy} onClose={onClose}>
      <div className="publish-form">
        <h2 className="text-lg font-semibold text-white">
          Push solution to GitHub
        </h2>
        <p className="studio-note">
          Only the source you review here is published, when you confirm.{" "}
          {accepted
            ? "This source has a local Accepted result."
            : "This source has not been confirmed Accepted."}
        </p>
        {error && (
          <p className="studio-error" role="alert">
            {error}
          </p>
        )}
        {busy && <p role="status">Connecting to GitHub…</p>}
        {outcome ? (
          <>
            <p role="status">
              ✓{" "}
              {outcome.prUrl
                ? "Committed on a new branch; pull request created."
                : outcome.prError
                  ? "Committed on a new branch. Pull request creation failed; open GitHub to create it."
                  : "Pushed successfully"}
            </p>
            <p>
              {outcome.path} · {outcome.branch}
            </p>
            {outcome.fileUrl && (
              <a
                href={outcome.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on GitHub
              </a>
            )}
            {outcome.prUrl && (
              <a href={outcome.prUrl} target="_blank" rel="noopener noreferrer">
                View pull request
              </a>
            )}
          </>
        ) : !connection?.connected ? (
          <>
            <p>
              Connect your GitHub account to choose a repository. GitHub tokens
              remain on the backend and connections expire after one hour or a
              server restart.
            </p>
            <button
              type="button"
              disabled={busy || connection?.configured === false}
              onClick={() =>
                void task(async () => {
                  const result = await integrationRequest<{ url: string }>(
                    user,
                    "github/connect",
                    { returnUrl: window.location.href },
                  );
                  window.location.assign(result.url);
                })
              }
            >
              Connect GitHub
            </button>
            {connection?.configured === false && (
              <p className="integration-note">
                The backend owner must configure a GitHub OAuth App before
                connection is available.
              </p>
            )}
            <a
              href="https://github.com/Abhay9935/devmentor-ai/blob/main/docs/practice-integrations.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Practice integrations setup guide
            </a>
            <button type="button" disabled={busy} onClick={() => void load()}>
              Retry connection check
            </button>
          </>
        ) : (
          <>
            <div className="studio-split-heading">
              <p>
                Connected as <strong>{connection.login}</strong>
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void task(async () => {
                    await integrationRequest(user, "github/disconnect");
                    setConnection({ ...connection, connected: false });
                  })
                }
              >
                Disconnect GitHub
              </button>
            </div>
            {!review ? (
              <>
                <label className="studio-field">
                  Repository
                  <select
                    aria-label="GitHub repository"
                    value={target.repository}
                    disabled={busy}
                    onChange={(e) => void chooseRepo(e.target.value)}
                  >
                    <option value="">Choose a repository</option>
                    {repos.map((r) => (
                      <option key={r.fullName} value={r.fullName}>
                        {r.fullName}
                        {r.private ? " (private)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {!repos.length && (
                  <p className="studio-note">
                    No writable repositories were returned. Create a repository
                    on GitHub or review the OAuth grant.
                  </p>
                )}
                <label className="studio-field">
                  Branch
                  <input
                    aria-label="GitHub branch"
                    list="github-branches"
                    value={target.branch}
                    maxLength={200}
                    disabled={busy}
                    onChange={(e) => update("branch", e.target.value)}
                  />
                  <datalist id="github-branches">
                    {branches.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </datalist>
                </label>
                <label className="studio-field">
                  Folder / filename
                  <input
                    aria-label="GitHub file path"
                    value={target.path}
                    maxLength={250}
                    disabled={busy}
                    onChange={(e) => update("path", e.target.value)}
                  />
                </label>
                <label className="studio-field">
                  Commit message
                  <input
                    aria-label="GitHub commit message"
                    value={target.message}
                    maxLength={300}
                    disabled={busy}
                    onChange={(e) => update("message", e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  disabled={
                    busy ||
                    !target.repository ||
                    !target.branch ||
                    !target.path ||
                    !target.message
                  }
                  onClick={() =>
                    void task(async () => {
                      const data = await integrationRequest<{
                        sha: string | null;
                      }>(user, "github/preview", target);
                      if (mounted.current) {
                        setReview(data);
                        setConflict(undefined);
                        setProtectedBranch(false);
                      }
                    })
                  }
                >
                  Review push
                </button>
              </>
            ) : (
              <>
                <h3>Confirm push</h3>
                <dl className="publish-summary">
                  <dt>Repository</dt>
                  <dd>{target.repository}</dd>
                  <dt>Branch</dt>
                  <dd>{target.branch}</dd>
                  <dt>File</dt>
                  <dd>{target.path}</dd>
                  <dt>Commit</dt>
                  <dd>{target.message}</dd>
                </dl>
                <details>
                  <summary>Review exact source</summary>
                  <pre className="publish-source">{source}</pre>
                </details>
                {review.sha && (
                  <div className="integration-note">
                    <p>A solution already exists at this path.</p>
                    <div className="studio-actions">
                      <button
                        type="button"
                        aria-pressed={conflict === "version"}
                        onClick={() => setConflict("version")}
                      >
                        Create New Version
                      </button>
                      <button
                        type="button"
                        aria-pressed={conflict === "replace"}
                        onClick={() => setConflict("replace")}
                      >
                        Replace Existing File
                      </button>
                    </div>
                    {conflict === "replace" && (
                      <p>
                        This will replace the existing file in a new Git commit.
                        Its history remains available.
                      </p>
                    )}
                  </div>
                )}
                {protectedBranch && (
                  <p className="integration-note">
                    The branch rejected a direct commit. Review this destination
                    and explicitly choose a new branch and pull request.
                  </p>
                )}
                <div className="studio-actions">
                  <button
                    type="button"
                    disabled={
                      busy || (!!review.sha && !conflict) || protectedBranch
                    }
                    onClick={() => void push()}
                  >
                    Push
                  </button>
                  <button
                    type="button"
                    disabled={busy || (!!review.sha && !conflict)}
                    onClick={() => void push(true)}
                  >
                    Create branch &amp; pull request
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setReview(undefined);
                      setConflict(undefined);
                      setProtectedBranch(false);
                    }}
                  >
                    Edit destination
                  </button>
                </div>
              </>
            )}
          </>
        )}
        <button type="button" disabled={busy} onClick={onClose}>
          {outcome ? "Close" : "Cancel"}
        </button>
      </div>
    </Modal>
  );
}
