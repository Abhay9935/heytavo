import { IntegrationFault } from "./github";
import {
  codeforcesLinks,
  type CodeforcesMapping,
  type CompetitiveSubmission,
} from "../../src/utils/competitivePlatforms";
/** Supported public data only. There is deliberately no submitSolution method. */
export function createCodeforcesIntegration(fetcher: typeof fetch = fetch) {
  const cache = new Map<string, { expires: number; value: any }>();
  let lastStart = 0,
    queue = Promise.resolve(),
    waiting = 0;
  async function request(
    method: "user.info" | "user.status" | "contest.standings",
    params: Record<string, string>,
  ) {
    const query = new URLSearchParams(params),
      key = method + "?" + query;
    const saved = cache.get(key);
    if (saved && saved.expires > Date.now()) return saved.value;
    if (waiting >= 10)
      throw new IntegrationFault(
        "Codeforces requests are busy. Retry shortly.",
        429,
      );
    waiting++;
    const task = queue.then(async () => {
      const cached = cache.get(key);
      if (cached && cached.expires > Date.now()) return cached.value;
      const delay = Math.max(0, 2100 - (Date.now() - lastStart));
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      lastStart = Date.now();
      let response: Response;
      try {
        response = await fetcher(`https://codeforces.com/api/${key}`, {
          signal: AbortSignal.timeout(10000),
          redirect: "error",
          headers: { Accept: "application/json" },
        });
      } catch {
        throw new IntegrationFault(
          "Codeforces could not be reached. Your source and profile handle are preserved; try later.",
          502,
        );
      }
      const reader = response.body?.getReader();
      if (!reader)
        throw new IntegrationFault("Codeforces returned no data.", 502);
      let bytes = 0,
        raw = "";
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 2000000)
            throw new IntegrationFault(
              "Codeforces returned too much data.",
              502,
            );
          raw += decoder.decode(value, { stream: true });
        }
        raw += decoder.decode();
      } finally {
        await reader.cancel();
      }
      let json: any;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new IntegrationFault(
          "Codeforces returned an invalid response.",
          502,
        );
      }
      if (!response.ok || json.status !== "OK")
        throw new IntegrationFault(
          "Codeforces could not find this public profile or contest, or is temporarily limiting requests. Check the handle and contest ID, then retry.",
          response.status === 429 ? 429 : 400,
        );
      for (const [k, v] of cache) if (v.expires < Date.now()) cache.delete(k);
      if (cache.size > 1000) cache.clear();
      cache.set(key, { expires: Date.now() + 20000, value: json.result });
      return json.result;
    });
    queue = task.then(
      () => undefined,
      () => undefined,
    );
    return task.finally(() => {
      waiting--;
    });
  }
  function handle(value: unknown) {
    if (typeof value !== "string" || !/^[a-zA-Z0-9_.-]{3,24}$/.test(value))
      throw new IntegrationFault(
        "Enter a public Codeforces handle (3–24 letters, numbers, dot, underscore or hyphen).",
      );
    return value;
  }
  return {
    supportsSubmission: false as const,
    async profile(value: unknown) {
      const name = handle(value),
        rows = await request("user.info", { handles: name });
      const p = rows[0];
      if (!p?.handle)
        throw new IntegrationFault("The Codeforces profile was not found.");
      return {
        handle: p.handle,
        rating: p.rating ?? null,
        rank: p.rank || "unrated",
        maxRating: p.maxRating ?? null,
        url: `https://codeforces.com/profile/${encodeURIComponent(p.handle)}`,
        ownershipVerified: false,
      };
    },
    async problem(mapping: CodeforcesMapping) {
      codeforcesLinks(mapping);
      const data = await request("contest.standings", {
        contestId: String(mapping.contestId),
        from: "1",
        count: "1",
        showUnofficial: "true",
      });
      const p = data.problems?.find(
        (p: any) => p.index === mapping.problemIndex,
      );
      if (!p)
        throw new IntegrationFault(
          "That problem index was not found in this contest.",
        );
      return {
        mapping,
        name: p.name,
        contestName: data.contest?.name,
        rating: p.rating,
        url: codeforcesLinks(mapping).problem,
      };
    },
    async submissions(value: unknown): Promise<CompetitiveSubmission[]> {
      const name = handle(value),
        rows = await request("user.status", {
          handle: name,
          from: "1",
          count: "100",
        });
      if (!Array.isArray(rows))
        throw new IntegrationFault(
          "Invalid Codeforces submission response.",
          502,
        );
      return rows
        .filter(
          (s) =>
            Number.isInteger(s.id) && Number.isInteger(s.problem?.contestId),
        )
        .map((s) => ({
          id: s.id,
          contestId: s.problem.contestId,
          problemIndex: s.problem.index,
          creationTimeSeconds: s.creationTimeSeconds,
          programmingLanguage: s.programmingLanguage,
          verdict: s.verdict || "TESTING",
          timeConsumedMillis: s.timeConsumedMillis || 0,
          memoryConsumedBytes: s.memoryConsumedBytes || 0,
          url: `https://codeforces.com/contest/${s.problem.contestId}/submission/${s.id}`,
        }));
    },
  };
}
