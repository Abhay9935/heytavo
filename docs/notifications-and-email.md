# DevMentor AI Notifications & Email

The notification system is server-authoritative. Browser code can read owner-scoped in-app notifications and update only `read` / `readAt`; it cannot create notices, change severity, publish releases, or send email.

## Cloud Run / Secret Manager configuration

Keep these values server-side only. In production, bind the sensitive values from Google Secret Manager into Cloud Run environment variables rather than putting them in Vite or source control.

- `EMAIL_DELIVERY_ENABLED=true` — explicit production delivery switch. Leave unset/false in local development.
- `EMAIL_PROVIDER=resend` — currently implemented transport. The `EmailProvider` interface allows replacement later.
- `EMAIL_PROVIDER_API_KEY` — provider credential (Secret Manager).
- `EMAIL_FROM` — verified sender identity.
- `APP_BASE_URL` — deployed DevMentor URL used for safe notification/deep links.
- `NOTIFICATION_ADMIN_SECRET` — Secret Manager value required by trusted product-update / announcement endpoints.
- `NOTIFICATION_CRON_SECRET` — Secret Manager value required by the digest/retention endpoint.

No email provider is configured by default. In-app notifications continue to work when email delivery is unavailable; email failure never fails project creation or repository scanning.

## Trusted operational endpoints

These are server/internal operations, not browser admin controls:

- `POST /api/internal/product-updates` with `x-devmentor-admin-secret`
- `POST /api/internal/system-announcement` with `x-devmentor-admin-secret`
- `POST /api/internal/notification-digest` with `x-devmentor-cron-secret` and `{ "frequency": "daily" | "weekly" }`

A Cloud Scheduler job can call the digest endpoint daily and/or weekly. The same run removes expired ordinary notifications. High/critical security/account/important notices do not receive automatic expiry.

## Email policy

- Critical: in-app; meaningful security/account/project/important events may also email according to user preferences.
- Normal: primarily in-app.
- Product updates: in-app; email only after explicit opt-in.
- Learning/practice/achievement: in-app; optional email/digest only after opt-in.
- Recipient: resolved by Firebase Admin from the authenticated user's verified account email; the browser never supplies an arbitrary system-email recipient.

## Publishing Academy / Practice / AI updates

Use the trusted product-update publisher with category `academy`, `practice`, or `ai`. This creates a real `productUpdates` record and deduplicated eligible-user notifications. Do not create notices from client-side page loads.
