import { randomInt } from "node:crypto";
import type { PracticeProblem } from "../../src/data/academy/types";
export interface JudgeCase {
  stdin: string;
  expectedStdout: string;
  public: boolean;
  label: string;
}
const line = (values: unknown[]) => `${values.join(" ")}\n`;
const arrayInput = (values: number[]) => `${values.length}\n${line(values)}`;
const ints = (input: string) =>
  input.trim().split(/\s+/).filter(Boolean).map(Number);
/** Trusted reference logic executes JavaScript only, never learner source. */
export function referenceNativeOutput(id: string, input: string): string {
  const a = ints(input),
    n = a[0] || 0,
    values = a.slice(1, 1 + n);
  switch (id) {
    case "DM0006": {
      let value = n,
        steps = 0;
      while (value >= 10) {
        value = String(value)
          .split("")
          .reduce((sum, c) => sum + Number(c), 0);
        steps++;
      }
      return line([steps]);
    }
    case "DM0018": {
      const composite = new Uint8Array(n + 1);
      let count = 0;
      for (let x = 2; x <= n; x++) {
        if (!composite[x]) {
          count++;
          for (let y = x * x; y <= n; y += x) composite[y] = 1;
        }
      }
      return line([count]);
    }
    case "DM0021":
      return line([a[0] ** a[1]]);
    case "DM0030": {
      let x = 1,
        y = 1;
      for (let i = 0; i < n; i++) [x, y] = [y, x + y];
      return line([x]);
    }
    case "DM0035":
      return line([((a[1] - a[0] + 1) * (a[0] + a[1])) / 2]);
    case "DM9001":
      return "Hello, World!\n";
    case "DM9002":
      return line([a[0] + a[1]]);
    case "DM9003":
      return line([n % 2 === 0 ? "EVEN" : "ODD"]);
    case "DM9004":
      return line([Math.max(...a)]);
    case "DM0001":
    case "DM9005":
      return line([(n * (n + 1)) / 2]);
    case "DM9006": {
      let v = 1n;
      for (let i = 2; i <= n; i++) v *= BigInt(i);
      return line([v]);
    }
    case "DM9007":
      return line([
        String(n)
          .split("")
          .reduce((s, c) => s + Number(c), 0),
      ]);
    case "DM9008":
      return line([values.reduce((s, v) => s + v, 0)]);
    case "DM9009":
      return line([values.indexOf(a[1 + n])]);
    case "DM9010":
      return line([input.trim().split("").reverse().join("")]);
    case "DM9011": {
      const s = input.trim();
      return line([s === s.split("").reverse().join("") ? "YES" : "NO"]);
    }
    case "DM9012":
      return line([a[1], a[0]]);
    case "DM9013":
      return line([
        n
          .toString(2)
          .split("")
          .filter((c) => c === "1").length,
      ]);
    case "DM0011":
    case "DM9014": {
      let [x, y] = a;
      while (y) [x, y] = [y, x % y];
      return line([x]);
    }
    case "DM9015": {
      let [x, y] = [0, 1];
      for (let i = 0; i < n; i++) [x, y] = [y, x + y];
      return line([x]);
    }
    case "DM9016": {
      const records = Array.from({ length: n }, (_, i) => ({
        id: a[1 + i * 2],
        score: a[2 + i * 2],
      }));
      records.sort((x, y) => y.score - x.score || x.id - y.id);
      return line([records[0].id]);
    }
    case "DM9017":
      return line([
        Array.from({ length: n }, (_, i) => a[1 + i * n + i]).reduce(
          (s, v) => s + v,
          0,
        ),
      ]);
    case "DM9018":
      return line([...values].sort((x, y) => x - y));
    case "DM9019": {
      const i = values.findIndex((v) => v >= a[n + 1]);
      return line([i < 0 ? n : i]);
    }
    case "DM9020": {
      let sum = 0;
      return line(values.map((v) => (sum += v)));
    }
    case "DM9021": {
      const stack: string[] = [];
      const closes: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
      for (const c of input.trim()) {
        if ("([{".includes(c)) stack.push(c);
        else if (stack.pop() !== closes[c]) return "NO\n";
      }
      return stack.length ? "NO\n" : "YES\n";
    }
    case "DM9022":
    case "DM9031": {
      const tokens = input.trim().split(/\s+/);
      const q = Number(tokens.shift()),
        items: number[] = [],
        out: string[] = [];
      for (let i = 0; i < q; i++) {
        const cmd = tokens.shift();
        if (cmd === "PUSH") items.push(Number(tokens.shift()));
        else if (id === "DM9022")
          out.push(items.length ? String(items.shift()) : "EMPTY");
        else items.pop();
      }
      return id === "DM9031"
        ? line(items)
        : out.length
          ? `${out.join("\n")}\n`
          : "";
    }
    case "DM9023": {
      const words = input.trim().split(/\s+/).slice(1),
        counts = new Map<string, number>();
      for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
      return [...counts.keys()]
        .sort()
        .map((w) => `${w} ${counts.get(w)}\n`)
        .join("");
    }
    case "DM9024": {
      let [b, d, w] = a;
      if (d > 0) b += d;
      if (w > 0 && w <= b) b -= w;
      return line([b]);
    }
    case "DM9025":
      return line([...new Set(values)].sort((x, y) => x - y));
    case "DM9026":
      return line(values.reverse());
    case "DM9027": {
      if (!n) return "0\n";
      const stack = [[0, 1]];
      let height = 0;
      while (stack.length) {
        const [node, depth] = stack.pop()!;
        height = Math.max(height, depth);
        for (const child of [a[1 + node * 2], a[2 + node * 2]])
          if (child >= 0) stack.push([child, depth + 1]);
      }
      return line([height]);
    }
    case "DM9028": {
      const m = a[1],
        edges = Array.from({ length: n }, () => [] as number[]);
      for (let i = 0; i < m; i++) {
        const [x, y] = [a[2 + 2 * i], a[3 + 2 * i]];
        edges[x].push(y);
        edges[y].push(x);
      }
      const source = a[2 + 2 * m],
        target = a[3 + 2 * m],
        dist = Array(n).fill(-1),
        queue = [source];
      dist[source] = 0;
      for (let i = 0; i < queue.length; i++)
        for (const v of edges[queue[i]])
          if (dist[v] < 0) {
            dist[v] = dist[queue[i]] + 1;
            queue.push(v);
          }
      return line([dist[target]]);
    }
    case "DM9029": {
      const ranges = Array.from({ length: n }, (_, i) => [
          a[1 + 2 * i],
          a[2 + 2 * i],
        ]).sort((x, y) => x[0] - y[0] || x[1] - y[1]),
        merged: number[][] = [];
      for (const r of ranges) {
        const last = merged.at(-1);
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else merged.push([...r]);
      }
      return merged.map(line).join("");
    }
    case "DM9030": {
      const capacity = a[1],
        dp = Array(capacity + 1).fill(0);
      for (let i = 0; i < n; i++) {
        const w = a[2 + 2 * i],
          v = a[3 + 2 * i];
        for (let c = capacity; c >= w; c--)
          dp[c] = Math.max(dp[c], dp[c - w] + v);
      }
      return line([dp[capacity]]);
    }
    case "DM9032":
      return line(values.filter((v) => v >= a[n + 1]));
    default:
      throw new Error("No authoritative test suite exists for this problem.");
  }
}
/** Inputs and expected results stay exclusively on the gateway. The final
 * randomized case changes per submission; it is never shipped to the client. */
export function createNativeSuite(
  problem: PracticeProblem,
  includeHidden: boolean,
): JudgeCase[] {
  const publicCases = (problem.stdinTests || []).map((t, i) => ({
    ...t,
    public: true,
    label: t.label || `Test ${i + 1}`,
  }));
  if (!publicCases.length)
    throw new Error("This problem has no public C/C++ suite.");
  if (!includeHidden) return publicCases;
  const k = randomInt(2, 20),
    v = randomInt(-1000, 1001),
    arr = [v, k, -k, 0, v];
  const inputs: Record<string, string[]> = {
    DM0001: [
      "1\n",
      "1000000\n",
      "999999\n",
      "2\n",
      line([randomInt(3, 1000000)]),
    ],
    DM0006: [
      "0\n",
      "10\n",
      "9875\n",
      "9007199254740991\n",
      line([randomInt(100000, 10000000)]),
    ],
    DM0011: [
      "1 0\n",
      "9 9\n",
      "1000000000 1\n",
      "18 48\n",
      "0 1\n",
      line([k * 5, k * 7]),
    ],
    DM0018: [
      "0\n",
      "2\n",
      "3\n",
      "100\n",
      "999\n",
      "1000000\n",
      line([randomInt(4, 10000)]),
    ],
    DM0021: [
      "0 1\n",
      "0 0\n",
      "2 0\n",
      "-1 1000000\n",
      "1 1000000\n",
      "-2 3\n",
      line([k, 5]),
    ],
    DM0030: [
      "2\n",
      "3\n",
      "40\n",
      "41\n",
      "45\n",
      "44\n",
      line([randomInt(5, 40)]),
    ],
    DM0035: [
      "0 0\n",
      "-1 1\n",
      "-1000000 1000000\n",
      "-10 -5\n",
      "999999 1000000\n",
      line([-k, k + 5]),
    ],
    DM9001: ["\t\n", "  \n", "\n\n", `${" ".repeat(k)}\n`],
    DM9002: ["-1000000 1000000\n", "0 0\n", "-5 -8\n", line([v, k])],
    DM9003: ["0\n", "-1000000\n", "999999\n", line([v])],
    DM9004: [
      "-7 -7 -7\n",
      "0 -1 0\n",
      "-1000000 1000000 9\n",
      line([v, k, -k]),
    ],
    DM9005: ["1\n", "100000\n", "99999\n", line([k])],
    DM9006: ["1\n", "20\n", "19\n", line([k])],
    DM9007: ["1000000000\n", "999999999\n", "1001\n", line([Math.abs(v) * k])],
    DM9008: [
      arrayInput([-1, -2, -3]),
      arrayInput([1000000, 1000000]),
      arrayInput([0]),
      arrayInput(arr),
    ],
    DM9009: [
      "0\n7\n",
      "4\n1 1 1 1\n1\n",
      "3\n-1 0 1\n1\n",
      `${arrayInput(arr)}${v}\n`,
    ],
    DM9010: ["Ab9!\n", "xy\n", "racecar\n", `native${k}\n`],
    DM9011: ["A\n", "Aa\n", "abba\n", `q${k}q\n`],
    DM9012: ["-2147483648 2147483647\n", "9 9\n", "-7 -2\n", line([v, k])],
    DM9013: ["4294967295\n", "2147483648\n", "1\n", line([2 ** k])],
    DM9014: ["7 0\n", "12 12\n", "999999937 1\n", line([k * 5, k * 7])],
    DM9015: ["1\n", "2\n", "50\n", line([k])],
    DM9016: [
      "2\n2 0\n1 0\n",
      "2\n99 100\n1 1\n",
      "1\n1 100\n",
      `3\n${k + 1} 80\n${k} 80\n${k + 2} 79\n`,
    ],
    DM9017: [
      "1\n0\n",
      "2\n-1 100\n99 -2\n",
      "3\n1 0 0\n0 2 0\n0 0 3\n",
      `2\n${v} 9\n8 ${k}\n`,
    ],
    DM9018: [
      arrayInput([3, 2, 1]),
      arrayInput([5, 5, 5]),
      arrayInput([-1]),
      arrayInput(arr),
    ],
    DM9019: [
      "3\n1 2 3\n-1\n",
      "3\n1 2 3\n9\n",
      "3\n1 1 1\n1\n",
      `${arrayInput([...arr].sort((x, y) => x - y))}${k}\n`,
    ],
    DM9020: [
      arrayInput([-5, 5, -5]),
      arrayInput([1000000, 1000000]),
      arrayInput([0]),
      arrayInput(arr),
    ],
    DM9021: ["{[()]}\n", ")\n", "((\n", `${"(".repeat(k)}${")".repeat(k)}\n`],
    DM9022: [
      "2\nPOP\nPOP\n",
      "3\nPUSH -1\nPOP\nPOP\n",
      "2\nPUSH 1\nPUSH 2\n",
      `3\nPUSH ${v}\nPUSH ${k}\nPOP\n`,
    ],
    DM9023: [
      "1\nx\n",
      "3\nz z z\n",
      "4\nA a Z z\n",
      `4\nword${k} x x word${k}\n`,
    ],
    DM9024: ["0 0 0\n", "0 50 50\n", "10 2 99\n", line([k, k, k])],
    DM9025: [
      arrayInput([5, 5, 5]),
      arrayInput([-5, 0, 5, -5]),
      arrayInput([0]),
      arrayInput(arr),
    ],
    DM9026: [
      arrayInput([0]),
      arrayInput([2, 2]),
      arrayInput([-5, 1, 7]),
      arrayInput(arr),
    ],
    DM9027: [
      "1\n-1 -1\n",
      "2\n-1 1\n-1 -1\n",
      "4\n1 -1\n2 -1\n3 -1\n-1 -1\n",
      `${k}\n${Array.from({ length: k }, (_, i) => `${i + 1 < k ? i + 1 : -1} -1\n`).join("")}`,
    ],
    DM9028: [
      "1 0\n0 0\n",
      "3 1\n0 1\n0 2\n",
      "3 2\n0 1\n1 2\n2 0\n",
      `${k} ${k - 1}\n${Array.from({ length: k - 1 }, (_, i) => `${i} ${i + 1}\n`).join("")}0 ${k - 1}\n`,
    ],
    DM9029: [
      "0\n",
      "3\n1 9\n2 3\n4 5\n",
      "2\n0 0\n1 1\n",
      `2\n${v} ${v + k}\n${v + 1} ${v + k + 1}\n`,
    ],
    DM9030: [
      "1 0\n1 99\n",
      "2 1\n2 5\n3 9\n",
      "2 4\n2 3\n2 3\n",
      `2 ${k}\n${k} ${k + 1}\n1 1\n`,
    ],
    DM9031: [
      "0\n",
      "3\nPOP\nPOP\nPOP\n",
      "3\nPUSH 5\nPUSH 2\nPOP\n",
      `4\nPUSH ${v}\nPOP\nPUSH ${k}\nPUSH ${v}\n`,
    ],
    DM9032: [
      "0\n5\n",
      "3\n1 2 3\n-10\n",
      "3\n2 2 2\n2\n",
      `${arrayInput(arr)}${k}\n`,
    ],
  };
  const hidden = inputs[problem.id];
  if (!hidden || hidden.length !== problem.hiddenTestCount)
    throw new Error("No authoritative hidden suite exists for this problem.");
  return [
    ...publicCases,
    ...hidden.map((stdin, i) => ({
      stdin,
      expectedStdout: referenceNativeOutput(problem.id, stdin),
      public: false,
      label: `Hidden ${i + 1}`,
    })),
  ];
}
