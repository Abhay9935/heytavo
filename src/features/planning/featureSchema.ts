import type { DbTable, Project } from "../../types/blueprint";
export function featureSchema(
  project: Project,
  tables: DbTable[],
  engine: string | undefined,
  kind: string,
): string {
  if (!tables.length) return "No persistent schema change required.";
  if (engine === "firestore")
    return JSON.stringify(
      {
        collections: tables.map((t) => ({
          name: t.name,
          fields: t.fields,
          indexes:
            kind === "chat"
              ? [
                  "conversation_id + created_at",
                  "conversation_id + user_id (membership key)",
                ]
              : ["owner_id + created_at"],
        })),
        rulesDraft:
          kind === "chat"
            ? `rules_version = '2';
service cloud.firestore { match /databases/{database}/documents {
 function signedIn() { return request.auth != null; }
 function member(cid) { return signedIn() && exists(/databases/$(database)/documents/conversation_members/$(cid + '_' + request.auth.uid)); }
 match /conversations/{cid} { allow read: if member(cid); allow write: if false; }
 match /conversation_members/{id} { allow read: if signedIn() && resource.data.user_id == request.auth.uid; allow write: if false; }
 match /messages/{id} { allow read: if member(resource.data.conversation_id); allow write: if false; }
}}`
            : `rules_version = '2';
service cloud.firestore { match /databases/{database}/documents {
 ${tables.map((t) => `match /${t.name}/{id} { allow read: if request.auth != null && resource.data.owner_id == request.auth.uid; allow write: if false; }`).join("\n ")}
}}`,
        writeBoundary:
          "All mutations go through the authenticated trusted API, which independently validates actor, ownership/membership and domain transitions. Admin SDK bypasses client rules; those checks are mandatory.",
        notes: [
          "Merge with existing rules; never replace unrelated policies.",
          "Do not grant client write access to scores, payment status, roles, audit records or recipient events.",
          "Use deterministic conversationId_userId membership document IDs; validate membership grants in trusted code.",
          "Test allowed and denied reads with the emulator before publishing.",
        ],
      },
      null,
      2,
    );
  if (engine === "mongodb")
    return JSON.stringify(
      {
        collections: tables.map((t) => ({
          name: t.name,
          validator: {
            required: t.fields.filter((f) => !f.isNullable).map((f) => f.name),
            fields: t.fields,
          },
          indexes:
            kind === "chat"
              ? [
                  "conversation_id + created_at",
                  "conversation_id + user_id (unique membership)",
                  "conversation_id + client_request_id (unique send)",
                ]
              : ["owner_id + created_at"],
        })),
        authorization:
          "No direct untrusted database access. Apply actor/membership predicates in the trusted API before every read and mutation.",
        concurrency:
          kind === "booking"
            ? "Use atomic reservation of resource/time slots or a transactional locking strategy; a preflight availability query alone cannot prevent overlapping bookings."
            : "Use unique request/event constraints for idempotent mutations.",
      },
      null,
      2,
    );
  const sqlite = engine === "d1",
    ident = (s: string) => '"' + s.replaceAll('"', '""') + '"',
    type = (s: string) =>
      s === "number"
        ? "numeric"
        : s === "timestamp"
          ? sqlite
            ? "text"
            : "timestamptz"
          : s === "array"
            ? sqlite
              ? "text"
              : "jsonb"
            : "text";
  const policies: string[] = [];
  const migrations = tables
    .map((t) => {
      const old = project.blueprint.database.tables.find(
          (v) => v.name === t.name,
        ),
        missing = t.fields.filter(
          (f) => !old?.fields.some((v) => v.name === f.name),
        );
      let ddl = old
        ? missing
            .map(
              (f) =>
                `ALTER TABLE ${ident(t.name)} ADD COLUMN ${sqlite ? "" : "IF NOT EXISTS "}${ident(f.name)} ${type(f.type)}; -- Backfill and validate before making this required.`,
            )
            .join("\n")
        : `CREATE TABLE IF NOT EXISTS ${ident(t.name)} (\n${t.fields.map((f) => `  ${ident(f.name)} ${type(f.type)}${f.isPrimary ? " PRIMARY KEY" : ""}${f.isNullable ? "" : " NOT NULL"}`).join(",\n")}\n);`;
      if (t.fields.some((f) => f.name === "owner_id"))
        ddl += `\nCREATE INDEX IF NOT EXISTS ${ident(t.name + "_owner_created")} ON ${ident(t.name)} (owner_id, created_at);`;
      if (engine === "supabase")
        policies.push(
          `\nALTER TABLE ${ident(t.name)} ENABLE ROW LEVEL SECURITY;\n-- Trusted server mutations only; no authenticated INSERT/UPDATE/DELETE policy.\nDROP POLICY IF EXISTS ${ident("feature_read_" + t.name)} ON ${ident(t.name)};\nCREATE POLICY ${ident("feature_read_" + t.name)} ON ${ident(t.name)} FOR SELECT TO authenticated USING (${kind === "chat" && t.name === "conversation_members" ? `user_id::text = auth.uid()::text` : kind === "chat" && t.name === "messages" ? `EXISTS (SELECT 1 FROM conversation_members m WHERE m.conversation_id = messages.conversation_id AND m.user_id::text = auth.uid()::text)` : kind === "chat" && t.name === "conversations" ? `EXISTS (SELECT 1 FROM conversation_members m WHERE m.conversation_id = conversations.id AND m.user_id::text = auth.uid()::text)` : `owner_id::text = auth.uid()::text`});`,
        );
      if (kind === "chat" && t.name === "conversation_members")
        ddl +=
          "\nCREATE UNIQUE INDEX IF NOT EXISTS feature_member_unique ON conversation_members (conversation_id, user_id);";
      if (kind === "chat" && t.name === "messages")
        ddl +=
          "\nCREATE UNIQUE INDEX IF NOT EXISTS feature_message_request_unique ON messages (conversation_id, client_request_id);";
      if (kind === "subscription" && t.name === "payment_events")
        ddl +=
          "\nCREATE UNIQUE INDEX IF NOT EXISTS feature_payment_event_unique ON payment_events (provider_event_id);";
      if (kind === "booking")
        ddl += sqlite
          ? "\n-- Reserve unique resource/time slots atomically; model multi-slot bookings in one transaction. Do not rely only on SELECT-then-INSERT."
          : "\n-- PostgreSQL overlap protection: confirm extension permissions and existing data before applying.\nCREATE EXTENSION IF NOT EXISTS btree_gist;\n-- Add once in a versioned migration, after checking for existing overlaps:\n-- ALTER TABLE bookings ADD CONSTRAINT no_booking_overlap EXCLUDE USING gist (resource_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status = 'confirmed');";
      return `-- Proposed ${sqlite ? "SQLite" : "PostgreSQL"} feature migration. Inspect existing schema, constraints and policies first.\n${ddl}\n-- Verify owner/membership reads and denied cross-owner requests with isolated fixtures.\n-- Configure least-privilege server credentials and enforce authorization before privileged writes.`;
    })
    .join("\n\n");
  // Membership policies can reference another new table: create every entity first.
  return [migrations, ...policies].join("\n\n");
}
