/**
 * Cloud Firestore Service
 * Strict ownership model: every document belongs to request.auth.uid (ownerId)
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { Project } from '../types/blueprint';
import { loadOwnedProjects } from './projectLoader';
import { deleteOwnedProject } from './projectDeletion';
import { createClientUuid } from '../utils/clientId';

/**
 * Firestore rejects `undefined` anywhere inside a document. Mentor AI-generated
 * blueprints legitimately omit optional nested fields, so remove only
 * undefined values while preserving Firebase sentinel/Timestamp objects.
 */
import { sanitizeForFirestore } from './serialization';

export interface FirestoreUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: any;
  lastLoginAt: any;
}

export interface FirestoreProjectDoc {
  id: string;
  ownerId: string;
  title: string;
  idea: string;
  appType: string;
  skillLevel: string;
  techStackPreference: string;
  needsLogin: boolean;
  needsAI: boolean;
  needsPayments: boolean;
  needsRealtime: boolean;
  status?: 'active' | 'completed' | 'paused';
  archived?: boolean;
  archivedAt?: any;
  createdAt: any;
  updatedAt: any;
}

export interface FirestoreBlueprintDoc {
  id?: string;
  projectId: string;
  ownerId: string;
  pages: any;
  frontend: any;
  backend: any;
  database: any;
  authentication: any;
  uiux: any;
  tools: any;
  security: any;
  testing: any;
  deployment: any;
  createdAt?: any;
  updatedAt?: any;
}

export interface FirestoreRoadmapProgressDoc {
  projectId: string;
  ownerId: string;
  taskId: string;
  completed: boolean;
  updatedAt: any;
}

export interface FirestoreGeneratedPromptDoc {
  projectId: string;
  ownerId: string;
  prompt: string;
  category: string;
  targetTool: string;
  createdAt: any;
}

/**
 * 1. Sync User Profile to users/{uid}
 */
export async function syncUserToFirestore(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        lastLoginAt: serverTimestamp(),
        displayName: user.displayName,
        photoURL: user.photoURL,
      });
    }
  } catch (err) {
    console.error('Error syncing user profile to Firestore:', err);
  }
}

/**
 * 2. Create Project and Blueprint in Firestore
 * Creates documents in projects/{projectId} and blueprints/{blueprintId}
 */
export async function createProjectWithBlueprint(
  userId: string,
  project: Project
): Promise<{ project: Project; projectId: string }> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured. Project creation requires cloud persistence.');
  }

  const projectId = project.id;
  const blueprintId = `bp_${projectId}`;

  // 1. Write to projects/{projectId}
  const projectRef = doc(db, 'projects', projectId);
  const projectData: FirestoreProjectDoc = {
    id: projectId,
    ownerId: userId,
    title: project.title,
    idea: project.appIdea,
    appType: project.targetPlatform,
    skillLevel: project.experienceLevel,
    techStackPreference: project.techStackPreference,
    needsLogin: project.needsLogin ?? true,
    needsAI: project.needsAI ?? false,
    needsPayments: project.needsPayments ?? false,
    needsRealtime: project.needsRealtime ?? false,
    status: project.status || 'active',
    archived: Boolean(project.archived),
    archivedAt: project.archived ? serverTimestamp() : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // 2. Prepare blueprints/{blueprintId}; both documents commit atomically below.

  const blueprintRef = doc(db, 'blueprints', blueprintId);
  const blueprintData: any = {
    projectId,
    ownerId: userId,
    overview: project.blueprint.overview,
    pages: project.blueprint.pages || [],
    frontend: project.blueprint.frontend || {},
    backend: project.blueprint.backend || {},
    database: project.blueprint.database || {},
    authentication: project.blueprint.authentication ?? null,
    uiux: project.blueprint.uiux || {},
    tools: project.blueprint.aiTools || [],
    promptGenerator: project.blueprint.promptGenerator || [],
    buildGuidance: project.blueprint.buildGuidance || null,
    productPlan: project.blueprint.productPlan || null,
    roadmap: project.blueprint.roadmap || [],
    security: project.blueprint.security || [],
    testing: project.blueprint.testing || [],
    deployment: project.blueprint.deployment || {},
    geminiData: project.blueprint.geminiData || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const batch = writeBatch(db);
  batch.set(projectRef, sanitizeForFirestore(projectData));
  batch.set(blueprintRef, sanitizeForFirestore(blueprintData));
  await batch.commit();

  const syncedProject: Project = {
    ...project,
    ownerId: userId,
  };

  return { project: syncedProject, projectId };
}

/**
 * 3. Fetch all Projects and their Blueprints for the logged-in user
 */
export async function getUserProjects(userId: string): Promise<Project[]> {
  if (!isFirebaseConfigured || !db) return [];

  return loadOwnedProjects(db, userId, getProjectRoadmapProgress);
}

/**
 * 4. Fetch roadmap progress mapping for a project
 */
export async function getProjectRoadmapProgress(
  userId: string,
  projectId: string
): Promise<Record<string, boolean>> {
  if (!isFirebaseConfigured || !db) return {};

  try {
    const progressCol = collection(db, 'roadmapProgress');
    const q = query(
      progressCol,
      where('ownerId', '==', userId),
      where('projectId', '==', projectId)
    );
    const snap = await getDocs(q);

    const progressMap: Record<string, boolean> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      if (data.taskId) {
        progressMap[data.taskId] = Boolean(data.completed);
      }
    });

    return progressMap;
  } catch (err) {
    console.warn('Error reading roadmap progress from Firestore:', err);
    return {};
  }
}

/**
 * 5. Record Roadmap Task Progress in roadmapProgress/{progressId}
 */
export async function recordRoadmapProgress(
  userId: string,
  projectId: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  try {
    const progressId = `${userId}_${projectId}_${taskId}`;
    const progressRef = doc(db, 'roadmapProgress', progressId);
    await setDoc(
      progressRef,
      {
        projectId,
        ownerId: userId,
        taskId,
        completed,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Error saving roadmap progress to Firestore:', err);
  }
}

/**
 * Persist project metadata and its generated blueprint together. This is the
 * canonical update path for edit/status/archive/roadmap changes.
 */
export async function updateProjectWithBlueprint(userId: string, project: Project): Promise<void> {
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  if (project.ownerId && project.ownerId !== userId) throw new Error('Cannot update a project owned by another user.');

  const projectRef = doc(db, 'projects', project.id);
  const blueprintRef = doc(db, 'blueprints', `bp_${project.id}`);
  const existing = await getDoc(projectRef);
  if (!existing.exists() || existing.data()?.ownerId !== userId) throw new Error('Project not found or access denied.');

  const batch = writeBatch(db);
  batch.set(projectRef, sanitizeForFirestore({
    id: project.id, ownerId: userId, title: project.title, idea: project.appIdea,
    appType: project.targetPlatform, skillLevel: project.experienceLevel, techStackPreference: project.techStackPreference,
    needsLogin: project.needsLogin ?? true, needsAI: project.needsAI ?? false, needsPayments: project.needsPayments ?? false, needsRealtime: project.needsRealtime ?? false,
    status: project.status || 'active', archived: Boolean(project.archived), archivedAt: project.archived ? (project.archivedAt || serverTimestamp()) : null,
    updatedAt: serverTimestamp(),
  }), { merge: true });
  batch.set(blueprintRef, sanitizeForFirestore({
    projectId: project.id, ownerId: userId,
    overview: project.blueprint.overview, pages: project.blueprint.pages, frontend: project.blueprint.frontend, backend: project.blueprint.backend,
    database: project.blueprint.database, authentication: project.blueprint.authentication || null, uiux: project.blueprint.uiux, tools: project.blueprint.aiTools,
    promptGenerator: project.blueprint.promptGenerator, buildGuidance: project.blueprint.buildGuidance || null,
    productPlan: project.blueprint.productPlan || null, roadmap: project.blueprint.roadmap,
    security: project.blueprint.security, testing: project.blueprint.testing, deployment: project.blueprint.deployment, geminiData: project.blueprint.geminiData || null,
    updatedAt: serverTimestamp(),
  }), { merge: true });
  await batch.commit();
}

/** Delete a user-owned project and its primary dependent documents. */
export async function deleteProjectForUser(userId: string, projectId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  await deleteOwnedProject(db, userId, projectId);
}

/**
 * 5. Record Generated Prompts in generatedPrompts/{promptId}
 */
export async function recordGeneratedPrompt(
  userId: string,
  projectId: string,
  prompt: string,
  category: string,
  targetTool: string,
  title = 'Saved prompt contract',
): Promise<void> {
  if (!isFirebaseConfigured || !db) throw new Error('Sign in with Firebase to save prompts.');

  try {
    const promptId = `${userId}_${createClientUuid()}`;
    const promptRef = doc(db, 'generatedPrompts', promptId);
    await setDoc(promptRef, {
      projectId,
      ownerId: userId,
      prompt,
      category,
      targetTool,
      title,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Error saving generated prompt to Firestore:', err);
    throw err;
  }
}

export interface SavedPromptContract { id: string; prompt: string; title: string; category: string; targetTool: string; }
export async function getGeneratedPrompts(userId: string, projectId: string): Promise<SavedPromptContract[]> {
  if (!isFirebaseConfigured || !db) return [];
  const result = await getDocsFromServer(query(collection(db, 'generatedPrompts'), where('ownerId', '==', userId), where('projectId', '==', projectId), orderBy('createdAt', 'desc'), limit(30)));
  return result.docs.flatMap((item) => {
    const row = item.data();
    return typeof row.prompt === 'string' ? [{ id: item.id, prompt: row.prompt, title: typeof row.title === 'string' ? row.title : row.prompt.split('\n')[0].slice(0, 100), category: String(row.category || ''), targetTool: String(row.targetTool || 'Mentor AI') }] : [];
  });
}
