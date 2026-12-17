import type { DiscoveryDraft, QuestionId } from "./discoveryEngine";

export const describesBusiness = (text: string) =>
  /^(?:my|our|a|an|the)\b.*\b(?:clinic|business|salon|studio|restaurant|store|shop|practice|portfolio|company|school|agency)$/i.test(text.trim());

/** Extract only concrete statements. Recommendations belong in the architecture
 * proposal; they must never be presented as things the user already confirmed. */
export function discoveryFacts(
  draft: DiscoveryDraft,
): Partial<Record<QuestionId, string>> {
  const a = draft.answers;
  const text = [a.idea, a.goal, a.features, a.workflow, a.users]
    .filter(Boolean)
    .join(". ");
  const facts: Partial<Record<QuestionId, string>> = {};
  if (draft.knownSkill) facts.experience = draft.knownSkill;
  const negativeClauses = [
    ...text.matchAll(
      /\b(?:do not|don['’]t) (?:need|want) ([^.;\n]+?)(?=\bbut\b|[.;\n]|$)/gi,
    ),
  ].map((match) => match[1]);
  const exclude = (terms: string) =>
    new RegExp(
      `\\b(?:no|without|(?:do not|don['’]t) (?:need|want))\\s+(?:any )?(?:${terms})\\b`,
      "i",
    ).test(text) ||
    negativeClauses.some(
      (clause) =>
        !/\b(?:with|use|include|add)\b/i.test(clause) &&
        new RegExp(`\\b(?:${terms})\\b`, "i").test(clause),
    );
  if (
    /free(?:[- ]to[- ]use)? (?:learning|study|education|platform|website|app|site|tool)/i.test(
      text,
    )
  )
    facts.payments = "No payments for now";
  const journey = (a.idea || "").match(
    /(?:journey|flow|session)[: ]+([^.!\n]+)/i,
  )?.[1];
  if (journey && /→|->|then/i.test(journey)) facts.journey = journey;
  const purpose = (a.idea || "").match(
    /\b(?:help|helps)\s+(.+?)(?:\.|$)/i,
  )?.[0];
  if (purpose) facts.goal = purpose;
  const success = (a.idea || "").match(
    /(?:success means|done when|complete when)[: ]+([^.!\n]+)/i,
  )?.[1];
  if (success) facts.success = success;
  if (
    /hackathon|college submission|startup MVP|production product|personal project/i.test(
      text,
    )
  )
    facts.scope = text.match(
      /hackathon|college submission|startup MVP|production product|personal project/i,
    )![0];
  if (exclude("payments?|checkout|subscriptions?"))
    facts.payments = "No payments for now";
  if (exclude("AI|chatbot")) facts.ai = "No AI";
  if (exclude("accounts?|login|sign[ -]?in")) facts.accounts = "No login";
  const audience = (a.idea || "").match(
    /\bfor\s+(.+?)(?=\s+(?:to|who|that|with|where|using)\b|[,.;\n]|$)/i,
  )?.[1];
  if (audience && !describesBusiness(audience)) facts.users = audience.trim();
  if (/\b(?:website|web app|web application)\b/i.test(text))
    facts.platform = "Web application";
  if (/\b(?:mobile app|android|ios)\b/i.test(text))
    facts.platform = "Mobile app";
  if (/\bdesktop app\b/i.test(text)) facts.platform = "Desktop app";
  if (/\b(?:api|backend service)\b/i.test(a.idea || "")) facts.platform = "API";
  if (
    /\b(?:no|without)\s+(?:user\s+)?(?:accounts?|login|sign[ -]?in)\b/i.test(
      text,
    )
  )
    facts.accounts = "No login";
  else {
    const auth = text.match(
      /(?:sign[ -]?in|log[ -]?in|authentication|accounts?)[^.;\n]{0,65}(?:google|github|email|password)/i,
    )?.[0];
    if (auth && !facts.accounts) {
      const methods = [
        /google/i.test(auth) && "Google",
        /github/i.test(auth) && "GitHub",
        /email|password/i.test(auth) && "Email/password",
      ].filter(Boolean);
      if (methods.length) facts.accounts = methods.join(", ");
    }
  }
  if (/\b(?:no|without)\s+(?:ai|chatbot|model integration)\b/i.test(text))
    facts.ai = "No AI";
  else if (
    !facts.ai &&
    /chat with (?:gemini|ta[bv]o ai|an? ai)|(?:gemini|ta[bv]o ai) (?:chat|assistant)|ai[- ](?:powered )?(?:evaluation|recommendations|summaries)|search\/rag|retrieval.augmented/i.test(
      text,
    )
  ) {
    facts.ai = /rag|retrieval|search/i.test(text)
      ? "Search/RAG over the supplied content"
      : /evaluat/i.test(text)
        ? "AI evaluation and feedback"
        : /recommend/i.test(text)
          ? "AI recommendations"
          : "AI assistant";
  }
  if (/\b(?:no|without)\s+(?:payments?|checkout|subscriptions?)\b/i.test(text))
    facts.payments = "No payments for now";
  else if (!facts.payments && /pay on delivery|cash on delivery/i.test(text))
    facts.payments = "Pay on delivery";
  else if (
    !facts.payments &&
    /paid (?:plans?|subscriptions?)|monthly subscription|subscription billing/i.test(
      text,
    )
  )
    facts.payments = "Subscriptions";
  else if (
    !facts.payments &&
    /online payments?|card checkout|one.time checkout/i.test(text)
  )
    facts.payments = "One-time checkout";
  if (/\b(?:no|without)\s+(?:saved data|database|persistence)\b/i.test(text))
    facts.data = "No saved data";
  else {
    const saved = [
      ...text.matchAll(
        /\b(?:save|store|upload|persist|track)\s+(?:their |my |the |user )?([^,.;\n]+?)(?=\s+and\s+(?:save|store|upload|chat|log|deploy|track)|[,.;\n]|$)/gi,
      ),
    ].map((m) => m[0].trim());
    if (saved.length) facts.data = saved.join(", ");
  }
  if (
    /\b(?:no|without)\s+(?:realtime|live updates|live tracking)\b/i.test(text)
  )
    facts.realtime = "No live updates";
  else {
    const live = text.match(
      /(?:live (?:order )?tracking|driver location|realtime (?:chat|collaboration)|live notifications|collaborative editing)[^.;\n]*/i,
    )?.[0];
    if (live) facts.realtime = live;
  }
  const deployment = text.match(
    /\b(?:deploy|host|launch|publish)(?:ed|ing)?\s+(?:it |this |the app )?(?:on|to|with|using)\s+(Firebase|Vercel|Google Cloud|AWS)\b/i,
  )?.[1];
  if (deployment) facts.deployment = deployment;
  const features = [
    ...text.matchAll(
      /\b(?:upload|save|browse|place|track|collect|organize|prioritize|generate|chat with|practice|review)\s+([^,.;\n]+?)(?=\s+and\s+(?:upload|save|browse|place|track|collect|organize|prioritize|generate|chat|practice|review|log|deploy)|[,.;\n]|$)/gi,
    ),
  ].map((m) => m[0].trim());
  if (features.length >= 2) facts.features = [...new Set(features)].join(", ");
  if (
    /\b(?:upload|guided lessons?|practice)\b/i.test(text) &&
    /\b(?:progress|saved sessions|save progress)\b/i.test(text)
  )
    facts.workflow = [facts.features, facts.data].filter(Boolean).join("; ");
  const files = text.match(/\bupload(?:ing)?\s+([^,.;\n]+)/i)?.[0];
  if (files && !/no uploads|without uploads/i.test(text)) facts.uploads = files;
  const notification = text.match(
    /(?:in.app|email|push|live|status)?\s*notifications?[^.;\n]*/i,
  )?.[0];
  if (notification) facts.notifications = notification.trim();
  const roles = (a.idea || "").match(/roles?[: ]+([^.;\n]+)/i)?.[1];
  if (roles && /,| and | & /i.test(roles)) facts.roles = roles;
  if (a.journey && /save|return|resume/i.test(a.journey) && !facts.data)
    facts.data = "Saved work for the stated user journey";
  if (a.journey && /sign in|log in/i.test(a.journey) && !facts.accounts)
    facts.accounts = "Managed sign-in (provider to confirm)";
  if (/private to each user|owner.only|organization.only/i.test(text))
    facts.security = "Private scoped access; verify authorization and deletion";
  return facts;
}
