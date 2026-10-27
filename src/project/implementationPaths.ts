/** Proposed paths for the selected stack. Consumers must map these to existing files. */
export function frontendPagePath(
  frontend: string | undefined,
  page: { route: string; id: string },
): string {
  return frontend === "astro"
    ? `src/pages${page.route === "/" ? "/index" : page.route}.astro`
    : frontend === "nextjs"
      ? `app${page.route === "/" ? "" : page.route}/page.tsx`
      : frontend === "flutter"
        ? `lib/screens/${page.id}_screen.dart`
        : frontend === "expo"
          ? `app${page.route === "/" ? "/index" : page.route}.tsx`
          : frontend === "sveltekit"
            ? `src/routes${page.route === "/" ? "" : page.route}/+page.svelte`
            : `src/features/${page.id}/Page.tsx`;
}
export function serverLayout(backend: string | undefined) {
  return {
    root:
      backend === "fastapi"
        ? "app"
        : backend === "supabase-edge"
          ? "supabase/functions"
          : backend === "firebase-functions"
            ? "functions/src"
            : backend === "workers"
              ? "src/worker"
              : "server",
    extension: backend === "fastapi" ? "py" : "ts",
  };
}
export function databasePaths(database: string | undefined): string[] {
  return database === "firestore"
    ? ["firestore.rules", "firestore.indexes.json", "docs/data-model.md"]
    : database === "mongodb"
      ? ["server/models/", "database/indexes.ts"]
      : database === "supabase"
        ? [
            "supabase/migrations/001_initial.sql",
            "supabase/tests/access.test.sql",
          ]
        : ["database/migrations/001_initial.sql", "tests/data-access.test.ts"];
}
