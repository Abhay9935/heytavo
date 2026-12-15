import { randomBytes } from "node:crypto";
export class IntegrationFault extends Error {
  constructor(
    message: string,
    public status = 400,
    public reason?: string,
  ) {
    super(message);
  }
}
interface GitHubConfig {
  clientId: string;
  clientSecret: string;
  callback: string;
  appOrigin: string;
  privateRepos: boolean;
}
interface Session {
  token: string;
  login: string;
  expires: number;
}
interface Pending {
  uid: string;
  returnUrl: string;
  expires: number;
}
export const readGitHubConfig = (): GitHubConfig | undefined => {
  const {
    GITHUB_OAUTH_CLIENT_ID: clientId,
    GITHUB_OAUTH_CLIENT_SECRET: clientSecret,
    GITHUB_OAUTH_CALLBACK_URL: callback,
  } = process.env;
  if (!clientId || !clientSecret || !callback) return;
  const appOrigin =
    process.env.PRACTICE_APP_ORIGIN ||
    "https://devblueprint-ai-abk-1022.web.app";
  const url = new URL(callback),
    app = new URL(appOrigin);
  if (
    url.protocol !== "https:" ||
    url.pathname !== "/api/integrations/github/callback" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    app.protocol !== "https:" ||
    app.origin !== appOrigin
  )
    throw new IntegrationFault(
      "The server GitHub OAuth URLs are invalid.",
      503,
    );
  return {
    clientId,
    clientSecret,
    callback,
    appOrigin,
    privateRepos: process.env.GITHUB_OAUTH_PRIVATE_REPOS === "true",
  };
};
export function validateGitHubTarget(value: any) {
  const { repository, branch, path, message } = value || {};
  if (
    typeof repository !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(
      repository,
    ) ||
    typeof branch !== "string" ||
    branch.length > 200 ||
    !/^[\w./-]+$/.test(branch) ||
    branch.startsWith("/") ||
    branch.endsWith("/") ||
    branch.includes("..") ||
    branch.includes("//") ||
    branch.endsWith(".lock")
  )
    throw new IntegrationFault("Choose a valid repository and branch.");
  // Only explicit learner source under solutions/, never credentials or workflows.
  if (
    typeof path !== "string" ||
    path.length > 250 ||
    !/^solutions\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:c|cpp|cc|java|py|js|ts|sql)$/.test(
      path,
    ) ||
    path.includes("..")
  )
    throw new IntegrationFault(
      "Use a source filename under solutions/ (for example solutions/hitavo/sum.c).",
    );
  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 300 ||
    /[\r\n\x00-\x1f]/.test(message)
  )
    throw new IntegrationFault(
      "Use a one-line commit message up to 300 characters.",
    );
  return { repository, branch, path, message: message.trim() };
}
/** Ephemeral server-only OAuth vault. Reconnect after restart; never use Firestore
 * or browser storage for GitHub tokens. Deploy one instance or replace this vault
 * with an encrypted, shared server-side store before horizontally scaling. */
export function createGitHubIntegration(
  fetcher: typeof fetch = fetch,
  config = readGitHubConfig,
) {
  const sessions = new Map<string, Session>(),
    states = new Map<string, Pending>(),
    pushing = new Set<string>();
  function prune() {
    const now = Date.now();
    for (const [k, v] of sessions) if (v.expires < now) sessions.delete(k);
    for (const [k, v] of states) if (v.expires < now) states.delete(k);
  }
  async function json(url: string, init: RequestInit = {}) {
    let res: Response;
    try {
      res = await fetcher(url, {
        ...init,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new IntegrationFault(
        "GitHub could not be reached. Your source is preserved; check the repository before retrying a timed-out push.",
        502,
      );
    }
    const text = await res.text();
    if (text.length > 2000000)
      throw new IntegrationFault("GitHub returned too much data.", 502);
    let data: any;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new IntegrationFault("GitHub returned an invalid response.", 502);
    }
    return { res, data };
  }
  async function api(
    uid: string,
    path: string,
    method = "GET",
    body?: unknown,
  ) {
    prune();
    const session = sessions.get(uid);
    if (!session)
      throw new IntegrationFault(
        "Connect GitHub again. Connections expire after one hour or a server restart.",
        401,
      );
    const result = await json(`https://api.github.com${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${session.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "HeyTavo",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (result.res.status === 401) {
      sessions.delete(uid);
      throw new IntegrationFault(
        "GitHub authorization expired. Reconnect GitHub.",
        401,
      );
    }
    return result;
  }
  async function checkRepo(uid: string, repository: string) {
    const { res, data } = await api(uid, `/repos/${repository}`);
    if (!res.ok || !data.permissions?.push)
      throw new IntegrationFault(
        "GitHub did not grant write access to this repository.",
        403,
      );
  }
  const contentPath = (repository: string, path: string) =>
    `/repos/${repository}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  async function existing(
    uid: string,
    t: ReturnType<typeof validateGitHubTarget>,
  ) {
    const { res, data } = await api(
      uid,
      `${contentPath(t.repository, t.path)}?ref=${encodeURIComponent(t.branch)}`,
    );
    if (res.status === 404) return undefined;
    if (!res.ok || typeof data.sha !== "string" || data.type !== "file")
      throw new IntegrationFault(
        "Could not inspect the destination file. Check branch and repository access.",
        res.status === 403 ? 403 : 400,
      );
    return data.sha as string;
  }
  return {
    async workspaceApi(uid: string, repository: string, path: string, method = "GET", body?: unknown) {
      return api(uid, `/repos/${repository}${path}`, method, body);
    },
    async workspaceRepository(uid: string, repository: string) {
      await checkRepo(uid, repository);
    },
    async workspaceArchive(uid: string, repository: string, sha: string): Promise<Buffer> {
      prune();
      const session = sessions.get(uid);
      if (!session) throw new IntegrationFault("Reconnect GitHub to run checks.", 401);
      const signal = AbortSignal.timeout(20000);
      const redirect = await fetcher(`https://api.github.com/repos/${repository}/tarball/${sha}`, {
        headers: { Authorization: `Bearer ${session.token}`, "User-Agent": "HeyTavo" },
        redirect: "manual",
        signal,
      });
      if (redirect.status === 401) {
        sessions.delete(uid);
        throw new IntegrationFault("GitHub authorization expired. Reconnect GitHub.", 401);
      }
      const location = redirect.headers.get("location");
      if (redirect.status !== 302 || !location) throw new IntegrationFault("Could not load the pinned repository snapshot.", 502);
      const url = new URL(location);
      if (url.origin !== "https://codeload.github.com" || url.username || url.password)
        throw new IntegrationFault("GitHub returned an unexpected archive destination.", 502);
      const archive = await fetcher(url, { redirect: "error", signal });
      if (!archive.ok || !archive.body) throw new IntegrationFault("Could not download the repository archive.", 502);
      const chunks: Buffer[] = [];
      let bytes = 0;
      const reader = archive.body.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 15_000_000) throw new IntegrationFault("The repository archive exceeds the build workspace limit.");
          chunks.push(Buffer.from(value));
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      return Buffer.concat(chunks);
    },
    status(uid: string) {
      prune();
      return {
        configured: !!config(),
        connected: sessions.has(uid),
        login: sessions.get(uid)?.login,
      };
    },
    connect(uid: string, returnUrl: string) {
      prune();
      const c = config();
      if (!c)
        throw new IntegrationFault(
          "GitHub publishing needs a server-side OAuth App. See the practice integrations setup guide.",
          503,
        );
      const url = new URL(returnUrl);
      if (url.origin !== c.appOrigin || url.username || url.password)
        throw new IntegrationFault("Invalid return URL.");
      if (states.size > 1000 || sessions.size > 1000)
        throw new IntegrationFault(
          "The connection service is busy. Try again later.",
          429,
        );
      for (const [key, pending] of states)
        if (pending.uid === uid) states.delete(key);
      const state = randomBytes(32).toString("hex");
      states.set(state, {
        uid,
        returnUrl: url.toString(),
        expires: Date.now() + 600000,
      });
      const auth = new URL("https://github.com/login/oauth/authorize");
      auth.search = new URLSearchParams({
        client_id: c.clientId,
        redirect_uri: c.callback,
        state,
        scope: c.privateRepos ? "repo" : "public_repo",
      }).toString();
      return { url: auth.toString() };
    },
    async callback(state: string, code: string) {
      prune();
      const pending = states.get(state);
      states.delete(state);
      const c = config();
      if (!pending || !c || !code || code.length > 300)
        throw new IntegrationFault(
          "The GitHub connection expired or was cancelled. Return to HeyTavo and reconnect.",
        );
      const { res, data } = await json(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            client_id: c.clientId,
            client_secret: c.clientSecret,
            redirect_uri: c.callback,
            code,
          }),
        },
      );
      if (
        !res.ok ||
        typeof data.access_token !== "string" ||
        data.token_type !== "bearer"
      )
        throw new IntegrationFault(
          "GitHub did not authorize the connection. Reconnect and approve repository access.",
          401,
        );
      const token = data.access_token;
      const profile = await json("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "HeyTavo",
        },
      });
      if (!profile.res.ok || typeof profile.data.login !== "string")
        throw new IntegrationFault("Could not verify the GitHub account.", 502);
      sessions.set(pending.uid, {
        token,
        login: profile.data.login,
        expires: Date.now() + 3600000,
      });
      const back = new URL(pending.returnUrl);
      back.searchParams.set("github", "connected");
      return back.toString();
    },
    async disconnect(uid: string) {
      const session = sessions.get(uid),
        c = config();
      sessions.delete(uid);
      if (session && c) {
        const { res } = await json(
          `https://api.github.com/applications/${encodeURIComponent(c.clientId)}/token`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}`,
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ access_token: session.token }),
          },
        );
        if (!res.ok && res.status !== 404)
          throw new IntegrationFault(
            "The local connection was removed. Revoke the app’s access in GitHub Settings → Applications to revoke the GitHub grant.",
            502,
          );
      }
      return { connected: false };
    },
    async repositories(uid: string) {
      const repositories: any[] = [];
      for (let page = 1; page <= 10; page++) {
        const { res, data } = await api(
          uid,
          `/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member&page=${page}`,
        );
        if (!res.ok || !Array.isArray(data))
          throw new IntegrationFault(
            "Could not load repositories. Check GitHub authorization or rate limits.",
            502,
          );
        repositories.push(
          ...data
            .filter((r) => r.permissions?.push && !r.archived)
            .map((r) => ({
              fullName: r.full_name,
              defaultBranch: r.default_branch,
              private: r.private,
            })),
        );
        if (data.length < 100) break;
      }
      return { repositories };
    },
    async branches(uid: string, repository: string) {
      validateGitHubTarget({
        repository,
        branch: "main",
        path: "solutions/check.c",
        message: "check",
      });
      await checkRepo(uid, repository);
      const branches: string[] = [];
      for (let page = 1; page <= 5; page++) {
        const { res, data } = await api(
          uid,
          `/repos/${repository}/branches?per_page=100&page=${page}`,
        );
        if (!res.ok || !Array.isArray(data))
          throw new IntegrationFault("Could not load branches.", 502);
        branches.push(...data.map((b) => b.name));
        if (data.length < 100) break;
      }
      return { branches };
    },
    async preview(uid: string, value: unknown) {
      const t = validateGitHubTarget(value);
      await checkRepo(uid, t.repository);
      return { sha: (await existing(uid, t)) || null };
    },
    async push(uid: string, value: any) {
      if (pushing.has(uid))
        throw new IntegrationFault(
          "Another publish is still in progress.",
          429,
        );
      pushing.add(uid);
      try {
        const t = validateGitHubTarget(value);
        if (
          typeof value.source !== "string" ||
          !value.source.trim() ||
          value.source.length > 64000
        )
          throw new IntegrationFault(
            "Use nonempty source up to 64,000 characters.",
          );
        if (
          /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b|\bAIza[0-9A-Za-z_-]{35}\b/.test(
            value.source,
          )
        )
          throw new IntegrationFault(
            "The source appears to contain a credential. Remove secrets before publishing.",
          );
        await checkRepo(uid, t.repository);
        const sha = await existing(uid, t);
        if (
          sha &&
          (value.conflict !== "replace" || value.expectedSha !== sha) &&
          value.conflict !== "version"
        )
          throw new IntegrationFault(
            "A solution exists or changed. Review the destination again before replacing it.",
            409,
            "file_conflict",
          );
        if (!sha && value.expectedSha)
          throw new IntegrationFault(
            "The destination changed. Review it again.",
            409,
            "file_conflict",
          );
        let branch = t.branch,
          path = t.path;
        if (value.conflict === "version" && sha)
          path = path.replace(
            /(\.[^.]+)$/,
            `-${Date.now()}-${randomBytes(3).toString("hex")}$1`,
          );
        if (value.createPr === true) {
          const base = await api(
            uid,
            `/repos/${t.repository}/git/ref/heads/${encodeURIComponent(t.branch)}`,
          );
          if (!base.res.ok || !base.data.object?.sha)
            throw new IntegrationFault("Could not read the base branch.", 502);
          branch = `hitavo/solution-${Date.now()}-${randomBytes(4).toString("hex")}`;
          const created = await api(
            uid,
            `/repos/${t.repository}/git/refs`,
            "POST",
            { ref: `refs/heads/${branch}`, sha: base.data.object.sha },
          );
          if (!created.res.ok)
            throw new IntegrationFault(
              "Could not create a solution branch. Check repository permissions.",
              403,
            );
        }
        const commit = await api(uid, contentPath(t.repository, path), "PUT", {
          message: t.message,
          content: Buffer.from(value.source, "utf8").toString("base64"),
          branch,
          ...(sha && path === t.path ? { sha } : {}),
        });
        if (!commit.res.ok) {
          if ([403, 422].includes(commit.res.status))
            throw new IntegrationFault(
              "This branch rejected the commit. You can explicitly publish on a new branch and open a pull request.",
              409,
              "protected_branch",
            );
          throw new IntegrationFault(
            commit.res.status === 409
              ? "The file changed while publishing. Review it again."
              : "GitHub did not confirm the commit. Check the repository before retrying.",
            commit.res.status === 409 ? 409 : 502,
            commit.res.status === 409 ? "file_conflict" : undefined,
          );
        }
        const fileUrl = commit.data.content?.html_url;
        if (value.createPr === true) {
          const pr = await api(uid, `/repos/${t.repository}/pulls`, "POST", {
            title: t.message,
            head: branch,
            base: t.branch,
            body: "Solution published explicitly from HeyTavo. Only the selected source file is included.",
          });
          if (!pr.res.ok) return { fileUrl, branch, path, prError: true };
          return { fileUrl, branch, path, prUrl: pr.data.html_url };
        }
        return { fileUrl, branch, path };
      } finally {
        pushing.delete(uid);
      }
    },
  };
}
