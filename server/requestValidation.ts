export function assertJsonObject(value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw Object.assign(new Error('Request body must be a JSON object.'), { statusCode: 400 });
  }
  let nodes = 0;
  const inspect = (item: unknown, depth: number) => {
    if (++nodes > 50000 || depth > 32) throw Object.assign(new Error('Request structure exceeds its limit.'), { statusCode: 400 });
    if (item && typeof item === 'object') for (const nested of Object.values(item)) inspect(nested, depth + 1);
  };
  inspect(value, 0);
}

export function optionalString(body: Record<string, unknown>, key: string, maximum: number) {
  const value = body[key];
  if (value !== undefined && value !== null && (typeof value !== 'string' || value.length > maximum)) {
    throw Object.assign(new Error(`${key} must be text of ${maximum} characters or fewer.`), { statusCode: 400 });
  }
}

export function optionalEnum(body: Record<string, unknown>, key: string, values: readonly string[]) {
  if (body[key] !== undefined && !values.includes(body[key] as string)) throw Object.assign(new Error(`Invalid ${key}.`), { statusCode: 400 });
}

export function validateImage(value: unknown) {
  if (value !== undefined && (typeof value !== 'string' || value.length > 3500000 || !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))) {
    throw Object.assign(new Error('Use a bounded PNG, JPEG, WebP or GIF image.'), { statusCode: 400 });
  }
}

export function validateBlueprintInput(body: Record<string, unknown>) {
  optionalString(body, 'title', 120);
  optionalEnum(body, 'experienceLevel', ['absolute_beginner', 'junior_coder', 'designer_switching', 'intermediate']);
  optionalEnum(body, 'targetPlatform', ['web_app', 'mobile_first', 'fullstack_saas', 'api_backend']);
  optionalEnum(body, 'techStack', ['react_vite_tailwind', 'nextjs_supabase', 'mern_stack', 'python_fastapi_react']);
  for (const key of ['needsLogin', 'needsAI', 'needsPayments', 'needsRealtime']) if (body[key] !== undefined && typeof body[key] !== 'boolean') throw Object.assign(new Error(`${key} must be a boolean.`), { statusCode: 400 });
  for (const key of ['targetUsers','problemStatement','mustHaveFeatures','dataRequirements','frontendRequirements','backendRequirements','databaseRequirements','aiRequirements','paymentRequirements','realtimeRequirements','deploymentRequirements','securityRequirements','designStyle','colorPreference','inspiration','deadline']) optionalString(body, key, 24000);
  if (body.discoveryPlan !== undefined) assertJsonObject(body.discoveryPlan);
  validateImage(body.uiReferenceImage);
}
