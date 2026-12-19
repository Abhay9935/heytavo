/**
 * Legal page content for HeyTavo (Privacy Policy + Terms of Service).
 *
 * TODO before publishing: fill in every placeholder below with real values.
 * These are intentionally left as visible [brackets] until the operator
 * provides them — do not publish the legal pages with placeholders showing.
 * Editing this one object updates both documents everywhere they appear.
 */
export const LEGAL_PLACEHOLDERS = {
  /** Operator / business name, your name or a registered business name. */
  operatorName: '[Your Name / Business Name]',
  /** Public contact + grievance email shown to users. */
  contactEmail: '[contact / grievance email]',
  /** Date the pages go live, e.g. '20 December 2026'. */
  effectiveDate: '[date of publishing]',
  /** City and state whose courts have jurisdiction, e.g. 'Lucknow, Uttar Pradesh'. */
  jurisdiction: '[City, State]',
  /** Days within which privacy/grievance emails are answered. */
  responseDays: '[7]',
  /** Days within which account-deletion requests are completed. */
  deletionDays: '[30]',
  /** Firebase/Firestore region note; confirm in Firebase Console, or remove. */
  firebaseRegion: '[CONFIRM: Firebase/Firestore region]',
} as const;

export const privacyPolicyMarkdown = `
# Privacy Policy — HeyTavo

**Effective date:** ${LEGAL_PLACEHOLDERS.effectiveDate}

HeyTavo ("HeyTavo", "we", "us") is an AI project-planning workspace that helps developers and founders turn a software idea into a project blueprint, roadmap, and implementation prompt. HeyTavo is operated by ${LEGAL_PLACEHOLDERS.operatorName}, based in India. You can contact us at ${LEGAL_PLACEHOLDERS.contactEmail}.

This Privacy Policy explains what personal data we collect when you use HeyTavo (https://tavoworkbench.web.app/), why we collect it, who we share it with, and the rights you have over it. By signing in and using HeyTavo, you agree to this policy.

## 1. Data we collect

**Account data.** HeyTavo uses Google sign-in through Firebase Authentication. When you sign in, we receive your name, email address, and profile photo from your Google account. We do not receive or store your Google password — HeyTavo has no password login of its own.

**Content you create.** The project ideas, descriptions, messages, attachments (such as screenshots you upload for analysis), and other content you enter into HeyTavo, along with the blueprints, roadmaps, and prompts generated for you. Your projects are private to your account by default.

**Technical data.** Like most websites, our infrastructure providers automatically process technical information needed to run and secure the service, such as IP address, browser/device information, and server logs.

**Data stored on your device.** HeyTavo stores drafts and preferences in your browser's local storage and IndexedDB so your work is not lost. This data stays on your device unless it is part of a project you save to your account. If you use a shared computer, other users of that computer may be able to see browser-local drafts.

**Security signals.** We use Firebase App Check with reCAPTCHA to verify that requests come from our real app and to prevent abuse. This processes signals about your browser and device for security purposes.

**Email preferences.** If you opt in to digest or update emails, we store that preference. These emails are sent only if you opt in, and you can manage your preferences from the link in the email.

We do **not** use advertising trackers or analytics cookies. We do not collect payment details — HeyTavo is currently free.

## 2. Why we use your data

- To provide the service: sign you in, save your projects, and generate blueprints, roadmaps, and prompts.
- To run AI features (see Section 3).
- To keep the service secure: prevent abuse, spam, and unauthorized access, and enforce rate limits.
- To send emails you have opted in to.
- To fix bugs and improve reliability, using logs and error information.

## 3. AI processing — please read this

HeyTavo's AI features are powered by Google's Gemini models through Firebase AI Logic and related Google services. **When you use an AI feature, the content you submit — your message, project idea, project plan, and any attachment — is sent to Google to generate the response.**

Google processes this data under its own terms and privacy policy (https://policies.google.com/privacy). Depending on the service tier, Google may use inputs to improve its models, as disclosed in the app before you send a message. **Please do not enter passwords, secret keys, or other people's private or confidential data into HeyTavo.**

AI-generated output can be wrong or incomplete. Always review blueprints, roadmaps, and prompts before acting on them.

## 4. Who we share data with

We share personal data only with the service providers needed to run HeyTavo:

- **Google (Firebase and Gemini)** — authentication, database, hosting, security (App Check/reCAPTCHA), and AI generation.
- Other infrastructure providers used to deliver the service (for example, email delivery for opted-in emails), only to the extent needed.

**We do not sell your personal data. We do not share it for advertising.**

We may disclose data if required by law, court order, or a lawful government request, or to protect the rights and safety of users and the service.

## 5. Cookies and local storage

HeyTavo does not use advertising or analytics cookies. We use browser storage (local storage / IndexedDB) and strictly necessary cookies or tokens for sign-in sessions, security checks (App Check/reCAPTCHA), and saving your drafts and preferences. Because these are necessary for the service to work, there is no cookie consent banner; you can clear this data anytime through your browser settings, though this may sign you out and remove local drafts.

## 6. How long we keep data, and deleting it

- **Projects and content:** kept in your account until you delete them. You can delete individual projects in the app, export all your data from Settings, and clear browser-local data.
- **Account deletion:** an in-app "delete my account" button is not available yet. To delete your entire account and all associated data, email us at ${LEGAL_PLACEHOLDERS.contactEmail} from your registered email address. We will delete your account data within ${LEGAL_PLACEHOLDERS.deletionDays} days of verifying your request, except where we must retain limited records to comply with law.
- **Logs and security data:** retained by our infrastructure providers for a limited period for security and debugging.

## 7. Your rights

Under India's Digital Personal Data Protection Act, 2023 (DPDP Act), you have the right to:

- **Access** a summary of the personal data we hold about you;
- **Correct or update** inaccurate or incomplete data;
- **Erase** your personal data (see Section 6);
- **Withdraw consent** for processing based on your consent (for example, opt-in emails), which may mean some features stop working;
- **Raise a grievance** with us (Section 10), and if unresolved, complain to the Data Protection Board of India.

To exercise any of these rights, email ${LEGAL_PLACEHOLDERS.contactEmail}. We will respond within ${LEGAL_PLACEHOLDERS.responseDays} days.

## 8. Children

HeyTavo is intended for users aged 18 and above. We do not knowingly collect personal data from children. If you believe a child has provided us personal data, contact us at ${LEGAL_PLACEHOLDERS.contactEmail} and we will delete it.

## 9. Security and international transfer

We use measures such as Google sign-in (no passwords stored by us), database rules that restrict each user to their own data, encrypted connections (HTTPS), rate limiting, and App Check abuse protection. No system is perfectly secure, and we cannot guarantee absolute security.

HeyTavo runs on Google Firebase infrastructure. Your data may be stored and processed on servers outside India ${LEGAL_PLACEHOLDERS.firebaseRegion}. Where data is transferred internationally, it remains subject to this policy and applicable Indian law.

If a personal data breach occurs, we will notify affected users and the Data Protection Board of India as required by applicable law.

## 10. Contact and grievances

For privacy questions, data requests, or grievances, contact:

${LEGAL_PLACEHOLDERS.operatorName}
Email: ${LEGAL_PLACEHOLDERS.contactEmail}

We aim to respond within ${LEGAL_PLACEHOLDERS.responseDays} days.

## 11. Changes to this policy

We may update this Privacy Policy as HeyTavo evolves (for example, if we introduce paid plans). We will post the updated version on this page with a new effective date, and for significant changes we will give reasonable notice in the app or by email.
`;

export const termsOfServiceMarkdown = `
# Terms of Service — HeyTavo

**Effective date:** ${LEGAL_PLACEHOLDERS.effectiveDate}

Welcome to HeyTavo. These Terms of Service ("Terms") govern your use of HeyTavo (https://tavoworkbench.web.app/), an AI project-planning workspace operated by ${LEGAL_PLACEHOLDERS.operatorName}, based in India ("HeyTavo", "we", "us").

By signing in or using HeyTavo, you agree to these Terms and to our Privacy Policy. If you do not agree, please do not use HeyTavo.

## 1. The service

HeyTavo helps developers and founders turn a software idea into an AI-generated project blueprint, development roadmap, and implementation prompt for AI coding tools. Features may change, be added, or be removed over time.

**AI output disclaimer.** HeyTavo's blueprints, roadmaps, prompts, and chat responses are generated by artificial intelligence (Google Gemini). AI output can be inaccurate, incomplete, or unsuitable for your situation. You must review and verify all output before relying on it or implementing it. HeyTavo does not provide professional, legal, financial, or engineering advice, and using its output is at your own risk and judgment.

## 2. Eligibility and your account

- You must be at least 18 years old to use HeyTavo.
- HeyTavo uses Google sign-in. You are responsible for keeping your Google account secure and for all activity under your HeyTavo account.
- Provide accurate information, and let us know at ${LEGAL_PLACEHOLDERS.contactEmail} if you suspect unauthorized use of your account.

## 3. Acceptable use

You agree not to:

- Use HeyTavo for anything illegal, harmful, or fraudulent, including planning wrongdoing;
- Generate or store content that infringes others' rights, or upload other people's personal or confidential data without the right to do so;
- Enter passwords, secret keys, or credentials into HeyTavo;
- Abuse the service: spam, automated scraping, bypassing rate limits or security measures (including App Check), reverse-engineering the service except where law expressly permits, or interfering with its operation;
- Resell or commercially redistribute access to HeyTavo without our written permission.

We may suspend or terminate accounts that violate these Terms or put the service or other users at risk.

## 4. Your content and AI output

- **Your content is yours.** You retain ownership of the ideas, text, and files you submit. You grant us a licence to store, process, and transmit your content (including to Google's AI services) solely to operate and provide HeyTavo to you, as described in the Privacy Policy.
- **AI output.** As between you and us, and to the extent permitted by law, you may use the blueprints, roadmaps, and prompts generated for you for your own projects, including commercial projects. We make no guarantee that AI output is original, non-infringing, or exclusive to you — similar output may be generated for other users.
- You are responsible for ensuring your content and your use of AI output comply with applicable law and third-party rights.

## 5. Free service and future paid plans

HeyTavo is currently provided free of charge. We may introduce paid plans, usage limits, or change free features in the future. If we do, we will give reasonable advance notice, and paid features will be subject to additional terms presented at purchase. Nothing in these Terms obliges us to keep any feature free forever.

## 6. Availability and warranty disclaimer

HeyTavo is provided "as is" and "as available", without warranties of any kind, express or implied, including fitness for a particular purpose, accuracy of AI output, or uninterrupted availability. We may perform maintenance, and the service may be unavailable from time to time. Keep your own copies of important work — you can export your data from Settings.

## 7. Limitation of liability

To the maximum extent permitted by law, we will not be liable for indirect, incidental, or consequential damages, or for loss of profits, data, or business opportunities arising from your use of HeyTavo or reliance on AI output. Our total liability for any claim relating to HeyTavo is limited to the amount you paid us for the service in the 12 months before the claim (which, while HeyTavo is free, is zero). Nothing in these Terms limits liability that cannot be limited under applicable law.

## 8. Suspension and termination

You may stop using HeyTavo at any time and request deletion of your account and data as described in the Privacy Policy. We may suspend or terminate your access if you violate these Terms, abuse the service, or if required by law. Sections that by nature should survive termination (ownership, disclaimers, liability limits, governing law) will survive.

## 9. Intellectual property

The HeyTavo name, logo, software, and site design belong to ${LEGAL_PLACEHOLDERS.operatorName} or its licensors. These Terms do not grant you any right to use them except to use the service as intended. Open-source components remain under their respective licences.

## 10. Third-party services

HeyTavo relies on Google services, including Firebase (authentication, database, hosting, App Check/reCAPTCHA) and Gemini AI models. Your use of HeyTavo is also subject to Google's applicable terms and privacy policy. We are not responsible for third-party services outside our control.

## 11. Governing law

These Terms are governed by the laws of India. Courts in ${LEGAL_PLACEHOLDERS.jurisdiction}, India will have jurisdiction over disputes arising from these Terms or your use of HeyTavo, subject to applicable consumer-protection law.

## 12. Changes to these Terms

We may update these Terms as HeyTavo evolves. We will post the updated version on this page with a new effective date, and for significant changes we will give reasonable notice in the app or by email. Continuing to use HeyTavo after changes take effect means you accept the updated Terms.

## 13. Contact

Questions about these Terms: ${LEGAL_PLACEHOLDERS.contactEmail}
`;
