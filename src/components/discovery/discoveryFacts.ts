import type { DiscoveryDraft, QuestionId } from './discoveryEngine';

/** Extract only concrete statements. Recommendations belong in the architecture
 * proposal; they must never be presented as things the user already confirmed. */
export function discoveryFacts(draft: DiscoveryDraft): Partial<Record<QuestionId, string>> {
  const a = draft.answers;
  const text = [a.idea, a.goal, a.features, a.workflow, a.users].filter(Boolean).join('. ');
  const facts: Partial<Record<QuestionId, string>> = {};
  const audience = (a.idea || '').match(
    /\bfor\s+(.+?)(?=\s+(?:to|who|that|with|where|using)\b|[,.;\n]|$)/i,
  )?.[1];
  if (audience) facts.users = audience.trim();
  if (/\b(?:website|web app|web application)\b/i.test(text)) facts.platform = 'Web application';
  if (/\b(?:mobile app|android|ios)\b/i.test(text)) facts.platform = 'Mobile app';
  if (/\bdesktop app\b/i.test(text)) facts.platform = 'Desktop app';
  if (/\b(?:api|backend service)\b/i.test(a.idea || '')) facts.platform = 'API';
  if (/\b(?:no|without)\s+(?:user\s+)?(?:accounts?|login|sign[ -]?in)\b/i.test(text))
    facts.accounts = 'No login';
  else {
    const auth = text.match(
      /(?:sign[ -]?in|log[ -]?in|authentication|accounts?)[^.;\n]{0,65}(?:google|github|email|password)/i,
    )?.[0];
    if (auth) {
      const methods = [
        /google/i.test(auth) && 'Google',
        /github/i.test(auth) && 'GitHub',
        /email|password/i.test(auth) && 'Email/password',
      ].filter(Boolean);
      if (methods.length) facts.accounts = methods.join(', ');
    }
  }
  if (/\b(?:no|without)\s+(?:ai|chatbot|model integration)\b/i.test(text)) facts.ai = 'No AI';
  else if (
    /chat with (?:gemini|an? ai)|gemini (?:chat|assistant)|ai[- ](?:powered )?(?:evaluation|recommendations|summaries)|search\/rag|retrieval.augmented/i.test(
      text,
    )
  ) {
    facts.ai = /rag|retrieval|search/i.test(text)
      ? 'Search/RAG over the supplied content'
      : /evaluat/i.test(text)
        ? 'AI evaluation and feedback'
        : /recommend/i.test(text)
          ? 'AI recommendations'
          : 'Gemini assistant';
  }
  if (/\b(?:no|without)\s+(?:payments?|checkout|subscriptions?)\b/i.test(text))
    facts.payments = 'No payments for now';
  else if (/pay on delivery|cash on delivery/i.test(text)) facts.payments = 'Pay on delivery';
  else if (/paid (?:plans?|subscriptions?)|monthly subscription|subscription billing/i.test(text))
    facts.payments = 'Subscriptions';
  else if (/online payments?|card checkout|one.time checkout/i.test(text))
    facts.payments = 'One-time checkout';
  if (/\b(?:no|without)\s+(?:saved data|database|persistence)\b/i.test(text))
    facts.data = 'No saved data';
  else {
    const saved = [
      ...text.matchAll(
        /\b(?:save|store|upload|persist|track)\s+(?:their |my |the |user )?([^,.;\n]+?)(?=\s+and\s+(?:save|store|upload|chat|log|deploy|track)|[,.;\n]|$)/gi,
      ),
    ].map((m) => m[0].trim());
    if (saved.length) facts.data = saved.join(', ');
  }
  if (/\b(?:no|without)\s+(?:realtime|live updates|live tracking)\b/i.test(text))
    facts.realtime = 'No live updates';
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
  if (features.length >= 2) facts.features = [...new Set(features)].join(', ');
  if (
    /\b(?:upload|guided lessons?|practice)\b/i.test(text) &&
    /\b(?:progress|saved sessions|save progress)\b/i.test(text)
  )
    facts.workflow = [facts.features, facts.data].filter(Boolean).join('; ');
  if (/private to each user|owner.only|organization.only/i.test(text))
    facts.security = 'Private scoped access; verify authorization and deletion';
  return facts;
}
