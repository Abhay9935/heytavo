import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFirestore } from 'firebase-admin/firestore';
import { requireAdminFirestore } from './firebaseAdminRuntime';
import { enforceRateLimit, verifyFirebaseRequest } from './security';
import {
  createWorkspaceModelProviders,
  WorkspaceModelError,
  type WorkspaceModelRequest,
} from './workspaceModelProviders';
import {
  workspaceProviderLabels,
  type WorkspaceModelConnection,
  type WorkspaceModelSelection,
  type WorkspaceModelUsage,
  type WorkspaceProvider,
} from '../src/types/workspaceModels';

export { WorkspaceModelError } from './workspaceModelProviders';

interface ConnectionRecord extends WorkspaceModelConnection {
  provider: WorkspaceProvider;
  ownerId: string;
  revision: string;
  encryptedKey: string;
}

const collectionName = 'workspaceModelConnections';
const validConnectionId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
const missing = () => new WorkspaceModelError('connection_missing', 'This model connection is missing. Connect a provider or choose another connection.', 404);

function addCostEstimate(provider: WorkspaceProvider, model: string, usage: WorkspaceModelUsage): WorkspaceModelUsage {
  let rates;
  try {
    const catalog = JSON.parse(process.env.WORKSPACE_MODEL_USD_PER_MILLION || '{}');
    rates = catalog?.[`${provider}/${model}`];
  } catch {
    return usage;
  }
  const usableRate = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (!usableRate(rates?.input) || !usableRate(rates?.output)) return usage;
  const readTokens = usage.cachedInputTokens ?? 0;
  const writeTokens = usage.cacheWriteInputTokens ?? 0;
  const inputTokens = Math.max(0, usage.inputTokens - readTokens - writeTokens);
  const cacheRead = usableRate(rates.cacheRead) ? rates.cacheRead : rates.input;
  const cacheWrite = usableRate(rates.cacheWrite) ? rates.cacheWrite : rates.input;
  const estimatedCostUsd = (inputTokens * rates.input + readTokens * cacheRead +
    writeTokens * cacheWrite + usage.outputTokens * rates.output) / 1_000_000;
  return Number.isFinite(estimatedCostUsd) ? { ...usage, estimatedCostUsd } : usage;
}

const store = {
  async get(id: string): Promise<ConnectionRecord | undefined> {
    requireAdminFirestore('Model connections');
    return (await getFirestore().collection(collectionName).doc(id).get()).data() as ConnectionRecord | undefined;
  },
  async list(ownerId: string): Promise<ConnectionRecord[]> {
    requireAdminFirestore('Model connections');
    const snapshot = await getFirestore().collection(collectionName).where('ownerId', '==', ownerId).get();
    return snapshot.docs.map(document => document.data() as ConnectionRecord);
  },
  async create(record: ConnectionRecord) {
    requireAdminFirestore('Model connections');
    const firestore = getFirestore();
    const connections = firestore.collection(collectionName);
    await firestore.runTransaction(async transaction => {
      const existing = await transaction.get(connections.where('ownerId', '==', record.ownerId).limit(12));
      if (existing.size >= 12)
        throw new WorkspaceModelError('connection_limit', 'Disconnect an existing connection before adding another.', 409);
      transaction.create(connections.doc(record.id), record);
    });
  },
  async change(id: string, uid: string, update: (current: ConnectionRecord) => Partial<ConnectionRecord> | null) {
    requireAdminFirestore('Model connections');
    const firestore = getFirestore();
    const ref = firestore.collection(collectionName).doc(id);
    await firestore.runTransaction(async transaction => {
      const record = (await transaction.get(ref)).data() as ConnectionRecord | undefined;
      if (!record || record.ownerId !== uid) throw missing();
      const changes = update(record);
      if (changes === null) transaction.delete(ref);
      else if (Object.keys(changes).length) transaction.update(ref, changes);
    });
  },
};

function encryptionKey(): Buffer {
  const encoded = process.env.WORKSPACE_MODEL_ENCRYPTION_KEY?.trim() ?? '';
  const key = Buffer.from(encoded, 'base64');
  if (!/^[A-Za-z0-9+/]{43}=$/.test(encoded) || key.length !== 32)
    throw new WorkspaceModelError('configuration_unavailable', 'This HeyTavo server needs its model credential encryption key configured.', 503);
  return key;
}

function associatedData(record: Pick<ConnectionRecord, 'ownerId' | 'id' | 'provider' | 'revision'>) {
  return Buffer.from(JSON.stringify([record.ownerId, record.id, record.provider, record.revision]));
}

function encryptKey(key: string, keyEncryptionKey: Buffer, record: ConnectionRecord) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyEncryptionKey, iv);
  cipher.setAAD(associatedData(record));
  const ciphertext = Buffer.concat([cipher.update(key, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(bytes => bytes.toString('base64')).join('.');
}

function decryptKey(record: ConnectionRecord, keyEncryptionKey: Buffer) {
  try {
    const [iv, tag, ciphertext] = record.encryptedKey.split('.').map(part => Buffer.from(part, 'base64'));
    const decipher = createDecipheriv('aes-256-gcm', keyEncryptionKey, iv);
    decipher.setAAD(associatedData(record));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    throw new WorkspaceModelError('credential_invalid', 'This credential could not be opened. Reconnect or choose another connection.', 401);
  }
}

function view({ id, label, provider, models, status }: ConnectionRecord): WorkspaceModelConnection {
  return { id, label, provider, models, status };
}

export function createWorkspaceModels(
  records = store,
  providers = createWorkspaceModelProviders(),
  getEncryptionKey = encryptionKey,
) {
  async function owned(uid: string, id: string) {
    if (!validConnectionId(id)) throw missing();
    const record = await records.get(id);
    if (!record || record.ownerId !== uid) throw missing();
    return record;
  }

  async function list(uid: string) {
    return (await records.list(uid)).map(view).sort((a, b) => a.label.localeCompare(b.label));
  }

  async function connect(uid: string, body: Record<string, unknown>, id?: string) {
    const prior = id ? await owned(uid, id) : undefined;
    const provider = prior?.provider ?? body.provider;
    if (provider !== 'openai' && provider !== 'anthropic')
      throw new WorkspaceModelError('invalid_request', 'Choose OpenAI or Anthropic.', 400);
    const key = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (!/^[A-Za-z0-9_-]{16,1024}$/.test(key))
      throw new WorkspaceModelError('invalid_request', 'Enter a valid provider API key.', 400);
    const keyEncryptionKey = getEncryptionKey();
    const record: ConnectionRecord = {
      ownerId: uid,
      id: prior?.id ?? randomUUID(),
      provider,
      label: prior?.label ?? ((typeof body.label === 'string' && body.label.trim().slice(0, 60)) || workspaceProviderLabels[provider]),
      revision: randomUUID(),
      encryptedKey: '',
      status: 'connected',
      models: await providers.list(provider, key),
    };
    record.encryptedKey = encryptKey(key, keyEncryptionKey, record);
    if (!prior) await records.create(record);
    else await records.change(record.id, uid, current => {
      if (current.revision !== prior.revision)
        throw new WorkspaceModelError('connection_changed', 'The connection changed while reconnecting. Refresh Models and try again.', 409);
      return record;
    });
    return view(record);
  }

  async function disconnect(uid: string, id: string) {
    if (!validConnectionId(id)) throw missing();
    await records.change(id, uid, () => null);
  }

  async function invoke(uid: string, selection: WorkspaceModelSelection, request: WorkspaceModelRequest) {
    const record = await owned(uid, selection?.connectionId);
    if (record.status === 'reconnect_required')
      throw new WorkspaceModelError('credential_invalid', 'Reconnect this API account or choose another connection.', 401);
    const model = record.models.find(candidate => candidate.id === selection.modelId);
    if (!model)
      throw new WorkspaceModelError('model_unavailable', 'This model is not listed for the selected connection. Choose another model or reconnect.', 403);

    const updateCurrent = (update: Parameters<typeof records.change>[2]) =>
      records.change(record.id, uid, current => current.revision === record.revision ? update(current) : {}).catch(() => {
        // A model call's response and usage remain usable if the health update fails.
      });

    try {
      const response = await providers.invoke(record.provider, decryptKey(record, getEncryptionKey()), model.id, request);
      if (!model.verified && response.text)
        await updateCurrent(current => ({ models: current.models.map(candidate => candidate.id === model.id ? { ...candidate, verified: true } : candidate) }));
      return response.usage ? { ...response, usage: addCostEstimate(record.provider, model.id, response.usage) } : response;
    } catch (error) {
      if (error instanceof WorkspaceModelError && error.code === 'credential_invalid') {
        await updateCurrent(() => ({ status: 'reconnect_required' }));
      }
      if (error instanceof WorkspaceModelError && error.code === 'model_unavailable' && model.verified) {
        await updateCurrent(current => ({ models: current.models.map(candidate => candidate.id === model.id ? { ...candidate, verified: false } : candidate) }));
      }
      throw error;
    }
  }

  return { list, connect, disconnect, invoke };
}

const models = createWorkspaceModels();
export const invokeWorkspaceModel = models.invoke;

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json')
    throw new WorkspaceModelError('invalid_request', 'Send a JSON request body.', 415);
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req) {
    length += Buffer.byteLength(chunk);
    if (length > 4096) throw new WorkspaceModelError('invalid_request', 'The model connection request is too large.', 413);
    chunks.push(Buffer.from(chunk));
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    // Report invalid syntax without echoing credentials.
  }
  throw new WorkspaceModelError('invalid_request', 'Send a valid JSON request body.', 400);
}

export async function handleWorkspaceModelsRequest(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, response: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(response));
  };
  try {
    const pathname = new URL(req.url ?? '/', 'https://heytavo.invalid').pathname;
    const route = /^\/api\/workspace\/models(?:\/([^/]+))?\/?$/.exec(pathname);
    if (!route) return send(404, { code: 'not_found', error: 'Model connection route not found.' });
    const [, id] = route;
    const methods = id ? ['PUT', 'DELETE'] : ['GET', 'POST'];
    if (!methods.includes(req.method ?? '')) {
      res.setHeader('Allow', methods.join(', '));
      return send(405, { code: 'invalid_request', error: 'Method not allowed.' });
    }
    if (req.method !== 'GET') {
      try { enforceRateLimit(req); } catch {
        throw new WorkspaceModelError('rate_limited', 'Too many connection changes. Try again in a minute.', 429);
      }
    }
    const user = await verifyFirebaseRequest(req);
    if (!user) throw new WorkspaceModelError('authentication_required', 'Sign in before managing model connections.', 401);
    if (req.method === 'GET') return send(200, { connections: await models.list(user.uid) });
    if (req.method === 'DELETE') {
      await models.disconnect(user.uid, id);
      return send(200, { disconnected: true });
    }
    return send(id ? 200 : 201, { connection: await models.connect(user.uid, await readBody(req), id) });
  } catch (error) {
    if (error instanceof WorkspaceModelError) return send(error.statusCode, { code: error.code, error: error.message });
    const status = Number((error as { statusCode?: number })?.statusCode);
    if (status === 401) return send(401, { code: 'authentication_required', error: 'Sign in again to manage your model connections.' });
    return send(503, { code: 'configuration_unavailable', error: 'Model connections are unavailable. Try again or check the server setup.' });
  }
}
