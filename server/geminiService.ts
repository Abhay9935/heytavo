import { AI_TRUST_POLICY } from "../src/utils/aiTrustPolicy";
import { logServerFailure } from "./securityLog";
/**
 * Server-Side Mentor AI Blueprint Generator
 * Securely calls Google GenAI using GEMINI_API_KEY from server environment.
 * Credentials are NEVER exposed to the frontend.
 */
import { createGenAIClient } from './genaiClient.ts';

export interface GeminiBlueprintResponse {
  projectName: string;
  summary: string;
  targetUsers: string[];
  coreFeatures: string[];
  pages: Array<{
    id?: string;
    name: string;
    path: string;
    type?: string;
    purpose: string;
    userGoal?: string;
    whoUsesIt?: string;
    dataNeeded?: string[];
    actionsAvailable?: string[];
    keyComponents: string[];
    beginnerTrap?: string;
    wireframeHints?: string[];
  }>;
  frontend: {
    framework: string;
    components: string[];
    routes: string[];
    stateManagement: string[];
    validation: string[];
    starterHooks?: Array<{ name: string; purpose: string }>;
  };
  backend: {
    responsibilities: string[];
    apis: Array<{
      id?: string;
      method: string;
      path: string;
      summary: string;
      authRequired: boolean;
      requestPayload?: string;
      responsePayload: string;
      commonErrors?: string[];
    }>;
    serverFunctions: string[];
  };
  database: {
    collections: Array<{
      name: string;
      description: string;
      fields: Array<{
        name: string;
        type: string;
        isPrimary?: boolean;
        isForeign?: boolean;
        description: string;
      }>;
      sampleDocument?: Record<string, any>;
    }>;
    relationships: Array<{
      from: string;
      to: string;
      type: string;
      description?: string;
    }>;
  };
  authentication: {
    needed: boolean;
    methods: string[];
    protectedAreas: string[];
    recommendedGoogleTool?: string;
    securityRulesExplanation?: string;
  };
  uiux: {
    layout: string[];
    components: string[];
    responsiveRequirements: string[];
    accessibility: string[];
    colorPalette?: Array<{
      role: string;
      hex: string;
      label: string;
      tailwindClass: string;
      usage: string;
    }>;
  };
  aiTools: Array<{
    name: string;
    category: string;
    whatItIs: string;
    whyNeeded: string;
    whatShouldBeBuilt: string;
    googleTool: string;
    beginnerFriendliness?: number;
  }>;
  prompts: Array<{
    id?: string;
    category: string;
    targetTool: string;
    title: string;
    contextSummary: string;
    promptContent: string;
  }>;
  roadmap: Array<{
    phaseNumber: number;
    phaseName: string;
    summary: string;
    tasks: Array<{
      id?: string;
      title: string;
      description: string;
      deliverable: string;
      criticalBeginnerPitfall: string;
      googleToolUsed: string;
      completed?: boolean;
    }>;
  }>;
  security: Array<{
    category: string;
    title: string;
    doThis: string;
    neverDoThis: string;
    codeGood: string;
    codeBad: string;
    explanation: string;
    googleTool: string;
  }>;
  testing: Array<{
    title: string;
    type: string;
    steps: string[];
    expectedResult: string;
    googleTool: string;
  }>;
  deployment: Array<{
    name: string;
    category: string;
    setupSteps: string[];
    googleTool: string;
    bestPractices: string[];
  }>;
}

const SYSTEM_INSTRUCTION = `${AI_TRUST_POLICY}\nYou are an expert software architect and beginner developer mentor.

Convert a user's app idea into the smallest practical software architecture needed for that project.
Explain concepts in beginner-friendly language.

For each recommendation include:
- what it is
- why it is needed
- what should be built
- which Google tool should be used

Recommend Google tools appropriately, such as:
- Mentor AI for planning/explanations
- Google AI Studio for rapid prototyping
- Antigravity IDE for codebase work
- Firebase Authentication for login
- Cloud Firestore for database
- Cloud Functions or Cloud Run for server logic
- Firebase Security Rules for authorization
- Secret Manager for secrets
- Chrome DevTools for debugging
- Lighthouse for performance/accessibility

CRITICAL DOMAIN-SEPARATION RULES:
- Every section must be project-specific. Do not recycle generic users/items/projects/dashboard boilerplate unless the app genuinely needs those exact concepts.
- Pages must describe page-only information: route, audience, purpose, data needed, user actions, components and wireframe hints.
- Frontend must describe component boundaries, routes, client state, validation and hooks only; do not repeat database or deployment prose.
- Backend must describe APIs, trusted business logic, integrations and error contracts only.
- Database must contain domain entities/collections specific to the app idea, not generic "items" unless the user literally builds an item manager.
- Authentication must contain identity methods, protected areas and role/access rules only.
- UI/UX must contain visual/layout/responsive/accessibility decisions only.
- Security must contain threat/control guidance only. Testing must contain executable verification scenarios only. Deployment must contain hosting/env/DNS/release steps only.
- AI tools, prompts and roadmap must each serve different purposes; do not repeat the same recommendation text across them.
- Prefer an empty array or a clearly stated not-required section over invented generic data.

DEPTH REQUIREMENTS — make the blueprint genuinely useful, not sparse:
- Pages: normally 5–10 project-specific routes/screens when the product needs them. For every page describe purpose, user goal, audience, required data, user actions, components, beginner traps and wireframe hints.
- Frontend: include a meaningful component inventory/tree, 4+ state/validation considerations, 4+ reusable hooks/helpers when appropriate, and a realistic folder structure.
- Backend: normally provide 4–8 useful API contracts for a full-stack app, including request/response shapes, auth requirement and realistic error cases. Include 3+ business responsibilities/services where appropriate.
- Database: model the real domain using enough collections/entities to support the user flows; include important fields, ownership fields, relationships and representative sample documents. Do not collapse a multi-entity product into a generic items table.
- UI/UX: provide 6+ concrete layout/design rules, responsive requirements and accessibility requirements where appropriate.
- AI tools: recommend 5–8 tools only when relevant and explain the distinct role of each.
- Prompts: provide 6–10 high-value project-specific prompts covering planning, UI, coding, backend/data, debugging, security/testing and deployment when relevant.
- Roadmap: normally use 4–6 phases with 3–6 concrete tasks per phase, each with a deliverable and beginner pitfall. Do not mark work complete unless the user explicitly supplied evidence.
- Security: provide 7–12 project-specific controls across authorization, secrets, validation/data safety, XSS/content safety, rate limiting/CORS and least privilege as applicable.
- Testing: provide 8–15 executable scenarios covering core workflow, invalid input, empty/loading/error states, auth/authorization when relevant, network failure, responsive/accessibility and AI failure modes when relevant.
- Deployment: include hosting setup, required environment variables, domain/DNS, preview/staging considerations, rollback/monitoring guidance and at least 6 pre-launch checks when relevant.
- Explanations should be concise but descriptive enough that a beginner understands WHAT to do, WHY it matters, WHERE it belongs, and HOW to verify it.

Return structured JSON only matching the requested schema. No markdown fences, no conversational text outside the JSON.`;

/**
 * Validates and normalizes Mentor AI response against required JSON schema
 */
export function validateGeminiBlueprint(raw: any): GeminiBlueprintResponse {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Mentor AI response is not a valid JSON object.');
  }

  // Ensure top-level required fields exist with fallbacks
  const validated: GeminiBlueprintResponse = {
    projectName: String(raw.projectName || raw.title || 'Application Blueprint').trim(),
    summary: String(raw.summary || raw.appIdea || 'Architecture plan and software specification.').trim(),
    targetUsers: Array.isArray(raw.targetUsers) ? raw.targetUsers.map(String) : [],
    coreFeatures: Array.isArray(raw.coreFeatures) ? raw.coreFeatures.map(String) : [],
    pages: Array.isArray(raw.pages) ? raw.pages : [],
    frontend: {
      framework: String(raw.frontend?.framework || ''),
      components: Array.isArray(raw.frontend?.components) ? raw.frontend.components : [],
      routes: Array.isArray(raw.frontend?.routes) ? raw.frontend.routes : [],
      stateManagement: Array.isArray(raw.frontend?.stateManagement) ? raw.frontend.stateManagement : [],
      validation: Array.isArray(raw.frontend?.validation) ? raw.frontend.validation : [],
      starterHooks: Array.isArray(raw.frontend?.starterHooks) ? raw.frontend.starterHooks : [],
    },
    backend: {
      responsibilities: Array.isArray(raw.backend?.responsibilities) ? raw.backend.responsibilities : [],
      apis: Array.isArray(raw.backend?.apis) ? raw.backend.apis : [],
      serverFunctions: Array.isArray(raw.backend?.serverFunctions) ? raw.backend.serverFunctions : [],
    },
    database: {
      collections: Array.isArray(raw.database?.collections) ? raw.database.collections : [],
      relationships: Array.isArray(raw.database?.relationships) ? raw.database.relationships : [],
    },
    authentication: {
      needed: Boolean(raw.authentication?.needed),
      methods: Array.isArray(raw.authentication?.methods) ? raw.authentication.methods : [],
      protectedAreas: Array.isArray(raw.authentication?.protectedAreas) ? raw.authentication.protectedAreas : [],
      recommendedGoogleTool: raw.authentication?.recommendedGoogleTool ? String(raw.authentication.recommendedGoogleTool) : undefined,
      securityRulesExplanation: raw.authentication?.securityRulesExplanation ? String(raw.authentication.securityRulesExplanation) : undefined,
    },
    uiux: {
      layout: Array.isArray(raw.uiux?.layout) ? raw.uiux.layout : [],
      components: Array.isArray(raw.uiux?.components) ? raw.uiux.components : [],
      responsiveRequirements: Array.isArray(raw.uiux?.responsiveRequirements) ? raw.uiux.responsiveRequirements : [],
      accessibility: Array.isArray(raw.uiux?.accessibility) ? raw.uiux.accessibility : [],
      colorPalette: Array.isArray(raw.uiux?.colorPalette) ? raw.uiux.colorPalette : [],
    },
    aiTools: Array.isArray(raw.aiTools) ? raw.aiTools : [],
    prompts: Array.isArray(raw.prompts) ? raw.prompts : [],
    roadmap: Array.isArray(raw.roadmap) ? raw.roadmap : [],
    security: Array.isArray(raw.security) ? raw.security : [],
    testing: Array.isArray(raw.testing) ? raw.testing : [],
    deployment: Array.isArray(raw.deployment) ? raw.deployment : [],
  };

  return validated;
}

/**
 * Clean and parse raw Mentor AI string response into JSON
 */
function parseGeminiJson(rawText: string): any {
  let cleaned = rawText.trim();

  // Strip markdown code fences if present.
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }

  const candidates: string[] = [cleaned];
  const objectMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objectMatch && objectMatch[0] !== cleaned) candidates.push(objectMatch[0]);

  // Mentor AI occasionally returns JSON-like output with trailing commas even when
  // application/json is requested. Repair only conservative syntax issues here.
  for (const candidate of candidates) {
    const repairedVariants = [
      candidate,
      candidate.replace(/,\s*([}\]])/g, '$1'),
    ];

    for (const variant of repairedVariants) {
      try {
        return JSON.parse(variant);
      } catch {
        // Continue to the next conservative repair candidate.
      }
    }
  }

  throw new Error('Mentor AI returned malformed JSON that could not be safely repaired.');
}

/**
 * Main server function to generate a blueprint using Mentor AI
 */
export async function generateBlueprintWithGemini(params: {
  idea: string;
  title?: string;
  experienceLevel?: string;
  targetPlatform?: string;
  techStack?: string;
  needsLogin?: boolean;
  needsAI?: boolean;
  needsPayments?: boolean;
  needsRealtime?: boolean;
  targetUsers?: string;
  problemStatement?: string;
  mustHaveFeatures?: string;
  dataRequirements?: string;
  frontendRequirements?: string;
  backendRequirements?: string;
  discoveryPlan?: string;
  databaseRequirements?: string;
  aiRequirements?: string;
  paymentRequirements?: string;
  realtimeRequirements?: string;
  deploymentRequirements?: string;
  securityRequirements?: string;
  designStyle?: string;
  colorPreference?: string;
  inspiration?: string;
  deadline?: string;
  uiReferenceImage?: string;
}): Promise<GeminiBlueprintResponse> {
  const genAI = createGenAIClient();

  if (!genAI) {
    const error:any = new Error('Mentor AI is not configured on this server runtime.');
    error.statusCode = 503;
    throw error;
  }

  const ai = genAI.client;

  const userPrompt = `Generate a comprehensive beginner-friendly software architecture blueprint for this app idea:

Title: "${params.title || 'My Application'}"
App Idea: "${params.idea}"
Problem to Solve: "${params.problemStatement || 'Not specified'}"
Target Users: "${params.targetUsers || 'Not specified'}"
Must-Have Features: "${params.mustHaveFeatures || 'Not specified'}"
Data / Content Requirements: "${params.dataRequirements || 'Not specified'}"
Frontend Requirements: "${params.frontendRequirements || 'Not specified'}"
Backend Requirements: "${params.backendRequirements || 'Not specified'}"
Approved Discovery Proposal: ${params.discoveryPlan || 'No structured proposal supplied; use the project brief.'}
Respect the confirmed features and excluded capabilities. Preserve relevant named entities and relationships from this proposal, refine their contracts, and explain assumptions. These are proposed contracts, not evidence of existing code or a production-ready application.
Database Requirements: "${params.databaseRequirements || 'Not specified'}"
AI Requirements: "${params.aiRequirements || 'Not specified'}"
Payment Requirements: "${params.paymentRequirements || 'Not specified'}"
Realtime Requirements: "${params.realtimeRequirements || 'Not specified'}"
Deployment Requirements: "${params.deploymentRequirements || 'Not specified'}"
Security Requirements: "${params.securityRequirements || 'Not specified'}"
Skill Level: "${params.experienceLevel || 'junior_coder'}"
Target Platform: "${params.targetPlatform || 'fullstack_saas'}"
Preferred Stack: "${params.techStack || 'react_vite_tailwind'}"
Desired UI Style: "${params.designStyle || 'Modern, clear, beginner-friendly'}"
Color Preference: "${params.colorPreference || 'Use an accessible professional palette'}"
Design Inspiration: "${params.inspiration || 'No specific inspiration'}"
Target Deadline: "${params.deadline || 'No fixed deadline'}"
Features Required:
- User Authentication: ${params.needsLogin !== false ? 'Yes' : 'No'}
- AI / LLM Integration: ${params.needsAI ? 'Yes' : 'No'}
- Payments / Billing: ${params.needsPayments ? 'Yes' : 'No'}
- Real-Time Synchronization: ${params.needsRealtime ? 'Yes' : 'No'}

If a UI reference image is attached, inspect it carefully and use it only as visual inspiration. Describe the useful layout, spacing, component hierarchy, interaction style, and visual patterns in the resulting UI/UX recommendations. Do not blindly copy branding or copyrighted artwork.

Respond strictly with valid JSON adhering to the exact schema specified in the system instructions.`;

  const contentParts: any[] = [{ text: userPrompt }];
  if (params.uiReferenceImage) {
    const imageMatch = params.uiReferenceImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (imageMatch) {
      contentParts.push({ inlineData: { mimeType: imageMatch[1], data: imageMatch[2] } });
    }
  }

  // Prefer fast models, but never let a busy upstream model leave the UI spinning indefinitely.
  // If both live attempts fail or time out, the validated project-aware fallback below is returned.
  const models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash'];
  const MODEL_TIMEOUT_MS = 12_000;
  let lastError: any = null;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts: contentParts }],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 7000,
          abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
        },
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error('Mentor AI returned an empty response.');
      }

      const parsed = parseGeminiJson(responseText);
      const validated = validateGeminiBlueprint(parsed);

      // If user provided a specific title, preserve it if Mentor AI was generic.
      if (params.title && params.title.trim()) {
        validated.projectName = params.title.trim();
      }

      console.info(`[GeminiService] Blueprint generated successfully with ${model}.`);
      return validated;
    } catch (err: any) {
      lastError = err;
      const message = String(err?.message || err || 'Unknown Mentor AI error');
      const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError' || /timed?\s*out|aborted/i.test(message);
      if (timedOut) {
        // A full model timeout usually means upstream/network availability is the
        // problem, not this specific model. Do not make project creation wait for
        // another complete timeout; let the client use DevMentor's deterministic
        // fallback blueprint immediately after this attempt.
        console.warn(`[GeminiService] Model ${model} timed out; returning control for fallback creation.`);
        break;
      }
      logServerFailure('blueprint-upstream', err);
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  const failure:any = new Error('Mentor AI is temporarily unavailable. Please retry.');
  failure.statusCode = 503;
  throw failure;
}
