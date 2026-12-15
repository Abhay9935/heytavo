# Security and privacy

## Release assessment

The audit branch clears the known production dependency findings from the initial npm audit. The public site still needs a verified workspace API, a separate isolated execution environment and a review of the deployed trust boundaries. This review covers defensive code inspection, isolated fixtures and local Firestore rules. It provides no certification of production security.

### Package findings

The production audit reported **eight affected package entries**. Some entries aggregate several advisories or inherit a finding through a dependency. HT-24 counts this as one remediation. Severity follows the registry. Runtime reachability and exploitation were not established.

| Registry severity | Baseline packages | After clean install |
|---|---|---|
| Critical | cross-spawn, websocket-driver | 0 |
| High | ws | 0 |
| Moderate | fast-xml-parser, glob, google-gax, minimatch, rimraf | 0 |
| Low / informational | None | 0 |

The compatible lockfile update required no forced upgrade. [Machine-readable comparison](evidence/dependencies.json) includes the advisory references. Repeat [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit) at release since the registry changes independently.

### Identity, permissions and data integrity

- Local verification tests distinguish invalid or expired sessions (401) from unavailable authentication services (503). Both paths deny access. Server logs omit raw verifier exceptions. The sign-in observer now owns profile synchronization.
- A user-supplied project link resolves against that account's owned projects. Local rules tests confirmed that cross-account reads and unauthorized changes fail. Direct client reads and changes to the seeded server-owned workspace model, run and configuration documents also failed for their nominal owner.
- The emulator rejected a stale batch after project deletion. Its paired blueprint write cannot commit independently. Tests include missing records, fresh sessions, 505 dependents and bulk notification updates. See the [rules guidance](https://firebase.google.com/docs/firestore/security/rules-conditions).
- Credential and model-owner checks used fixture accounts. The gVisor check ran a synthetic repository with a preloaded image. Production OAuth, key custody, attestation, provider billing and delivery were outside this verification.

### Privacy and remaining decisions

**The account download covers account details, profile, preferences and projects.** History, notices and every other stored record are outside this export. The label now reflects its contents. The analytics preference controls dashboard insights, including the next action based on a recorded error. It does not erase operational logs or disable error recovery. Browser tests simulate a saved refusal, a failed preference read, opt-in and a subsequent opt-out while the dashboard is open. Live multi-device propagation remains unverified.

**HT-28** needs an explicit retention decision for dependent documents, workspace runs, billing history and late writes. Use a server-managed deletion lifecycle, deny new writes to retiring projects, and prove the retention policy with emulator tests. [Firestore deletion guidance](https://firebase.google.com/docs/firestore/manage-data/delete-data) explains the lack of automatic cascading.

**HT-29** needs the real ingress topology and worker capacity. Define trusted application ingress, bounded per-account and shared worker admission, observable queue depth and recovery under load. [Express](https://expressjs.com/en/guide/behind-proxies.html) and [Cloud Tasks](https://docs.cloud.google.com/tasks/docs/configuring-queues) describe the relevant controls. No load or adversarial testing targeted production.

**HT-26** blocks release of automated builds. Keep provider credentials and encryption material on the server. Validate both frontend origins, the OAuth callback, Firebase Admin authorization and an isolated runner with test accounts before release. The current GitHub OAuth session store is process-local. Configure reconnect behavior before scaling across multiple instances.
