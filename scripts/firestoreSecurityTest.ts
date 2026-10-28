import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

const [host, port] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8088"
).split(":");
assert.ok(
  ["127.0.0.1", "localhost"].includes(host),
  "Security tests may only use a local emulator.",
);
process.env.FIRESTORE_EMULATOR_HOST = `${host}:${port}`;
const env = await initializeTestEnvironment({
  projectId: "demo-devmentor-security",
  firestore: {
    host,
    port: Number(port),
    rules: readFileSync("firestore.rules", "utf8"),
  },
});
const a = env.authenticatedContext("user-a").firestore(),
  b = env.authenticatedContext("user-b").firestore(),
  guest = env.unauthenticatedContext().firestore();
let denied = 0,
  allowed = 0;
const deny = async (p: Promise<unknown>) => {
  await assertFails(p);
  denied++;
};
const allow = async (p: Promise<unknown>) => {
  await assertSucceeds(p);
  allowed++;
};
try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const uid of ["user-a", "user-b"]) {
      await setDoc(doc(db, "projects", `${uid}_project`), {
        ownerId: uid,
        title: "Private project",
      });
      for (const name of [
        "blueprints",
        "roadmapProgress",
        "generatedPrompts",
        "projectWorkspaceState",
        "aiConversations",
        "repositoryScans",
        "practiceProgress",
        "practiceSubmissions",
        "courseProgress",
      ])
        await setDoc(doc(db, name, `${uid}_record`), {
          ownerId: uid,
          projectId: `${uid}_project`,
          marker: "private",
        });
      await setDoc(doc(db, "users", uid), { displayName: "Private profile" });
      await setDoc(doc(db, "users", uid, "activities", "private"), {
        ownerId: uid,
        action: "private",
      });
      await setDoc(doc(db, "notifications", `${uid}_notice`), {
        userId: uid,
        inAppVisible: true,
        read: false,
        title: "Private notification",
      });
    }
    await setDoc(doc(db, "_serverRateLimits", "internal"), {
      count: 1,
      resetAt: Date.now() + 60000,
    });
  });
  for (const name of [
    "projects",
    "blueprints",
    "roadmapProgress",
    "generatedPrompts",
    "projectWorkspaceState",
    "aiConversations",
    "repositoryScans",
    "practiceProgress",
    "practiceSubmissions",
    "courseProgress",
  ]) {
    const foreign = doc(
      a,
      name,
      name === "projects" ? "user-b_project" : "user-b_record",
    );
    await deny(getDoc(foreign));
    await deny(updateDoc(foreign, { marker: "attack" }));
    await deny(deleteDoc(foreign));
    await deny(
      setDoc(foreign, { ownerId: "user-a", projectId: "user-a_project" }),
    );
    await deny(
      getDocs(query(collection(a, name), where("ownerId", "==", "user-b"))),
    );
    await deny(
      getDoc(
        doc(
          guest,
          name,
          name === "projects" ? "user-a_project" : "user-a_record",
        ),
      ),
    );
    const owned = doc(
      a,
      name,
      name === "projects" ? "user-a_project" : "user-a_record",
    );
    await allow(getDoc(owned));
    await allow(updateDoc(owned, { marker: "owner update" }));
    await deny(updateDoc(owned, { ownerId: "user-b" }));
    if (
      [
        "blueprints",
        "roadmapProgress",
        "generatedPrompts",
        "projectWorkspaceState",
        "aiConversations",
        "repositoryScans",
      ].includes(name)
    ) {
      await deny(updateDoc(owned, { projectId: "user-b_project" }));
      await deny(
        setDoc(doc(a, name, "forged-" + name), {
          ownerId: "user-a",
          projectId: "user-b_project",
        }),
      );
    }
    await allow(
      setDoc(doc(a, name, "owner-created-" + name), {
        ownerId: "user-a",
        projectId: "user-a_project",
      }),
    );
    await allow(deleteDoc(doc(a, name, "owner-created-" + name)));
  }
  for (const path of [
    "users/user-b",
    "users/user-b/activities/private",
    "notifications/user-b_notice",
    "_serverRateLimits/internal",
  ]) {
    await deny(getDoc(doc(a, path)));
    await deny(setDoc(doc(a, path), { ownerId: "user-a" }));
    await deny(deleteDoc(doc(a, path)));
  }
  await allow(getDoc(doc(a, "users/user-a")));
  await allow(getDoc(doc(a, "users/user-a/activities/private")));
  await deny(
    setDoc(doc(a, "notifications", "forged"), {
      userId: "user-a",
      inAppVisible: true,
      read: false,
    }),
  );
  await allow(
    updateDoc(doc(a, "notifications", "user-a_notice"), {
      read: true,
      readAt: serverTimestamp(),
    }),
  );
  await deny(
    updateDoc(doc(a, "notifications", "user-a_notice"), { title: "Changed" }),
  );
  await deny(
    updateDoc(doc(a, "notifications", "user-a_notice"), { userId: "user-b" }),
  );
  await allow(deleteDoc(doc(a, "notifications", "user-a_notice")));
  const batch = writeBatch(a);
  batch.set(doc(a, "projects", "atomic-project"), { ownerId: "user-a" });
  batch.set(doc(a, "blueprints", "atomic-blueprint"), {
    ownerId: "user-a",
    projectId: "atomic-project",
  });
  await allow(batch.commit());
  await allow(getDoc(doc(b, "projects", "user-b_project")));
  await deny(setDoc(doc(guest, "projects", "guest"), { ownerId: "user-a" }));
  const { initializeApp, deleteApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { enforceUserRateLimit } = await import("../server/rateLimit");
  const admin = initializeApp({ projectId: "demo-devmentor-security" });
  const adminDb = getFirestore(admin);
  const previous = process.env.RATE_LIMIT_BACKEND;
  process.env.RATE_LIMIT_BACKEND = "firestore";
  try {
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        enforceUserRateLimit("quota-test-owner", "/api/project-assistant"),
      ),
    );
    const successes = results.filter((r) => r.status === "fulfilled").length;
    assert.ok(
      successes > 0 && successes <= 12,
      "Concurrent instances cannot overrun the UID budget",
    );
    for (const result of results)
      if (result.status === "rejected")
        assert.ok([429, 503].includes(result.reason.statusCode));
    await enforceUserRateLimit("quota-other-owner", "/api/project-assistant");
    console.log(
      `Atomic Firestore quota check passed: ${successes}/20 concurrent calls admitted within the 12-call budget; another owner is independent.`,
    );
  } finally {
    if (previous === undefined) delete process.env.RATE_LIMIT_BACKEND;
    else process.env.RATE_LIMIT_BACKEND = previous;
    await adminDb.terminate();
    await deleteApp(admin);
  }
  console.log(
    `Firestore ownership security passed: ${denied} denied cross-user/guest/forged/privileged operations; ${allowed} allowed owner operations including atomic project/blueprint creation. All data is emulator-only.`,
  );
} finally {
  await env.cleanup();
}
