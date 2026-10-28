import { logServerFailure } from "./securityLog";
import { assertJsonObject, validateBlueprintInput } from './requestValidation.ts';
import type { IncomingMessage, ServerResponse } from 'http';
import { generateBlueprintWithGemini } from './geminiService.ts';
import { enforceRateLimit, verifyFirebaseRequest } from './security.ts';

/**
 * Server API Handler for POST /api/generate-blueprint
 * Compatible with Node http request listener, Express, and Vite configureServer middleware.
 */
export async function handleGenerateBlueprintRequest(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  // API responses are private and should never be cached or sniffed.
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.statusCode = 405;
    res.end(JSON.stringify({ success: false, error: 'Method Not Allowed. Use POST.' }));
    return;
  }

  try {
    enforceRateLimit(req);
    await verifyFirebaseRequest(req);

    const buffers: Buffer[] = [];
    let totalBytes = 0;
    const MAX_BODY_BYTES = 4 * 1024 * 1024;
    for await (const chunk of req) {
      const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      totalBytes += buffer.length;
      if (totalBytes > MAX_BODY_BYTES) {
        res.statusCode = 413;
        res.end(JSON.stringify({ success: false, error: 'Request payload is too large.' }));
        return;
      }
      buffers.push(buffer);
    }
    const bodyStr = Buffer.concat(buffers).toString('utf-8');
    let body: any = {};

    if (bodyStr) {
      try {
        body = JSON.parse(bodyStr);
        assertJsonObject(body);
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, error: 'Malformed JSON payload in request body.' }));
        return;
      }
    }

    validateBlueprintInput(body);
    const {
      idea,
      title,
      experienceLevel,
      targetPlatform,
      techStack,
      needsLogin,
      needsAI,
      needsPayments,
      needsRealtime,
      targetUsers,
      problemStatement,
      mustHaveFeatures,
      dataRequirements,
      frontendRequirements,
      backendRequirements,
      databaseRequirements,
      aiRequirements,
      paymentRequirements,
      realtimeRequirements,
      deploymentRequirements,
      securityRequirements,
      designStyle,
      colorPreference,
      inspiration,
      deadline,
      uiReferenceImage,
    } = body;

    if (!idea || typeof idea !== 'string' || !idea.trim()) {
      res.statusCode = 400;
      res.end(JSON.stringify({ success: false, error: 'Project idea is required.' }));
      return;
    }

    if (idea.trim().length > 4000) {
      res.statusCode = 400;
      res.end(JSON.stringify({ success: false, error: 'Project idea must be 4000 characters or fewer.' }));
      return;
    }

    if (title != null && String(title).trim().length > 120) {
      res.statusCode = 400;
      res.end(JSON.stringify({ success: false, error: 'Project title must be 120 characters or fewer.' }));
      return;
    }

    const blueprint = await generateBlueprintWithGemini({
      idea: idea.trim(),
      title: title ? String(title).trim() : undefined,
      experienceLevel,
      targetPlatform,
      techStack,
      needsLogin: needsLogin !== false,
      needsAI: Boolean(needsAI),
      needsPayments: Boolean(needsPayments),
      needsRealtime: Boolean(needsRealtime),
      targetUsers: targetUsers ? String(targetUsers).slice(0, 1000) : undefined,
      problemStatement: problemStatement ? String(problemStatement).slice(0, 1500) : undefined,
      mustHaveFeatures: mustHaveFeatures ? String(mustHaveFeatures).slice(0, 1800) : undefined,
      dataRequirements: dataRequirements ? String(dataRequirements).slice(0, 1200) : undefined,
      frontendRequirements: frontendRequirements ? String(frontendRequirements).slice(0, 1500) : undefined,
      backendRequirements: backendRequirements ? String(backendRequirements).slice(0, 1500) : undefined,
      discoveryPlan: body.discoveryPlan && typeof body.discoveryPlan === 'object' && !Array.isArray(body.discoveryPlan) ? JSON.stringify(body.discoveryPlan).slice(0, 24000) : undefined,
      databaseRequirements: databaseRequirements ? String(databaseRequirements).slice(0, 1500) : undefined,
      aiRequirements: aiRequirements ? String(aiRequirements).slice(0, 1500) : undefined,
      paymentRequirements: paymentRequirements ? String(paymentRequirements).slice(0, 1000) : undefined,
      realtimeRequirements: realtimeRequirements ? String(realtimeRequirements).slice(0, 1000) : undefined,
      deploymentRequirements: deploymentRequirements ? String(deploymentRequirements).slice(0, 1500) : undefined,
      securityRequirements: securityRequirements ? String(securityRequirements).slice(0, 1500) : undefined,
      designStyle: designStyle ? String(designStyle).slice(0, 500) : undefined,
      colorPreference: colorPreference ? String(colorPreference).slice(0, 500) : undefined,
      inspiration: inspiration ? String(inspiration).slice(0, 800) : undefined,
      deadline: deadline ? String(deadline).slice(0, 300) : undefined,
      uiReferenceImage: typeof uiReferenceImage === 'string' && uiReferenceImage.startsWith('data:image/') ? uiReferenceImage : undefined,
    });

    res.statusCode = 200;
    res.end(JSON.stringify({ success: true, blueprint }));
  } catch (err: any) {
    logServerFailure('generate-blueprint', err);
    const statusCode = Number(err?.statusCode) || 500;
    res.statusCode = statusCode;
    const safeMessage = statusCode < 500
      ? (err?.message || 'Request failed.')
      : 'Internal server error while generating the blueprint.';
    res.end(JSON.stringify({ success: false, error: safeMessage }));
  }
}
