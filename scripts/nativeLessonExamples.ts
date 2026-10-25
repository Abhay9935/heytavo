import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { cCourse } from "../src/data/academy/native/cCourse";
import { cppCourse } from "../src/data/academy/native/cppCourse";
// Only fixed, reviewed course examples are compiled here. This test is NOT an
// application runtime or a mechanism for running arbitrary submitted user code.
const root = mkdtempSync(join(tmpdir(), "devmentor-authored-examples-"));
try {
  let count = 0;
  for (const course of [cCourse, cppCourse])
    for (const lesson of course.lessons) {
      const cpp = course.id === "cpp",
        file = join(root, `${lesson.id}.${cpp ? "cpp" : "c"}`),
        binary = join(root, lesson.id);
      writeFileSync(file, lesson.code);
      try {
        execFileSync(
          cpp ? "g++" : "gcc",
          [
            cpp ? "-std=c++17" : "-std=c17",
            "-Wall",
            "-Wextra",
            "-Werror",
            file,
            "-o",
            binary,
          ],
          { timeout: 15000, stdio: "pipe" },
        );
        const output = execFileSync(binary, [], {
          input: lesson.sampleInput || "",
          timeout: 1500,
          cwd: root,
          encoding: "utf8",
        });
        assert.equal(
          output.trimEnd(),
          lesson.expectedOutput.trimEnd(),
          lesson.id,
        );
        count++;
      } catch (cause) {
        console.error(`Authored lesson failed: ${lesson.id}`);
        throw cause;
      }
    }
  console.log(
    `Compiled and executed ${count} trusted authored C/C++ lesson examples; observed output matches the published output.`,
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
