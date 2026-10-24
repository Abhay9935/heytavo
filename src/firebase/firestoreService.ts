/**
 * Cloud Firestore Service
 * Strict ownership model: every document belongs to request.auth.uid (ownerId)
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import { Project } from '../types/blueprint';
import { createEmptyBlueprint } from '../data/emptyProject';

/**
 * Firestore rejects `undefined` anywhere inside a document. Mentor AI-generated
 * blueprints legitimately omit optional nested fields, so remove only
 * undefined values while preserving Firebase sentinel/Timestamp objects.
 */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as T;
  }

  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    const isPlainObject = proto === Object.prototype || proto === null;
    if (!isPlainObject) return value;

    const cleaned = Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, nested]) => nested !== undefined)
        .map(([key, nested]) => [key, sanitizeForFirestore(nested)])
    );
    return cleaned as T;
  }

  return value;
}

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

  try {
    const projectsCol = collection(db, 'projects');
    // Avoid a composite-index dependency here. Query ownership only, then sort
    // the small per-user project list in memory. A missing Firestore index must
    // never make the whole workspace look like the user has zero projects.
    const q = query(projectsCol, where('ownerId', '==', userId));
    const snap = await getDocs(q);

    if (snap.empty) {
      return [];
    }

    const projects: Project[] = [];

    for (const docSnap of snap.docs) {
      const data = docSnap.data() as FirestoreProjectDoc;

      // Fetch matching blueprint from blueprints collection
      const blueprintRef = doc(db, 'blueprints', `bp_${docSnap.id}`);
      const bpSnap = await getDoc(blueprintRef);
      const bpData = bpSnap.exists() ? (bpSnap.data() as any) : null;

      // Fetch roadmap progress for this project
      const progressMap = await getProjectRoadmapProgress(userId, docSnap.id);

      // Reconstruct roadmap with saved task completion states
      const rawRoadmap = bpData?.roadmap || [];
      const updatedRoadmap = rawRoadmap.map((phase: any) => ({
        ...phase,
        tasks: (phase.tasks || []).map((task: any) => ({
          ...task,
          completed: progressMap[task.id] !== undefined ? progressMap[task.id] : Boolean(task.completed),
        })),
      }));

      // Reconstruct only information that was actually persisted for this project.
      // Missing legacy sections stay honestly empty; they are never replaced with a
      // hardcoded React/Firebase demo blueprint during reads.
      const emptyBlueprint = createEmptyBlueprint(data.idea);
      const loadedProject: Project = {
        id: docSnap.id,
        ownerId: data.ownerId,
        title: data.title,
        appIdea: data.idea,
        appType: data.appType,
        skillLevel: data.skillLevel,
        needsLogin: data.needsLogin,
        needsAI: data.needsAI,
        needsPayments: data.needsPayments,
        needsRealtime: data.needsRealtime,
        status: data.status || 'active',
        archived: Boolean(data.archived),
        archivedAt: data.archivedAt?.toDate ? data.archivedAt.toDate().toISOString() : (data.archivedAt || null),
        experienceLevel: (data.skillLevel as any) || 'junior_coder',
        targetPlatform: (data.appType as any) || 'web_app',
        techStackPreference: (data.techStackPreference as any) || 'react_vite_tailwind',
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : '',
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : undefined,
        blueprint: {
          ...emptyBlueprint,
          overview: bpData?.overview ?? emptyBlueprint.overview,
          pages: Array.isArray(bpData?.pages) ? bpData.pages : [],
          frontend: bpData?.frontend ?? emptyBlueprint.frontend,
          backend: bpData?.backend ?? emptyBlueprint.backend,
          database: bpData?.database ?? emptyBlueprint.database,
          authentication: bpData?.authentication,
          uiux: bpData?.uiux ?? emptyBlueprint.uiux,
          aiTools: Array.isArray(bpData?.tools) ? bpData.tools : [],
          promptGenerator: Array.isArray(bpData?.promptGenerator) ? bpData.promptGenerator : [],
          buildGuidance: bpData?.buildGuidance || undefined,
          roadmap: updatedRoadmap,
          security: Array.isArray(bpData?.security) ? bpData.security : [],
          testing: Array.isArray(bpData?.testing) ? bpData.testing : [],
          deployment: bpData?.deployment ?? emptyBlueprint.deployment,
          geminiData: bpData?.geminiData ?? null,
        },
      };
      projects.push(loadedProject);
    }

    return projects.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (err) {
    console.error('Error fetching user projects from Firestore:', err);
    return [];
  }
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
    promptGenerator: project.blueprint.promptGenerator, buildGuidance: project.blueprint.buildGuidance || null, roadmap: project.blueprint.roadmap,
    security: project.blueprint.security, testing: project.blueprint.testing, deployment: project.blueprint.deployment, geminiData: project.blueprint.geminiData || null,
    updatedAt: serverTimestamp(),
  }), { merge: true });
  await batch.commit();
}

/** Delete a user-owned project and its primary dependent documents. */
export async function deleteProjectForUser(userId: string, projectId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  const projectRef = doc(db, 'projects', projectId);
  const existing = await getDoc(projectRef);
  if (!existing.exists() || existing.data()?.ownerId !== userId) throw new Error('Project not found or access denied.');

  const [roadmapSnap, promptSnap] = await Promise.all([
    getDocs(query(collection(db, 'roadmapProgress'), where('ownerId', '==', userId), where('projectId', '==', projectId))),
    getDocs(query(collection(db, 'generatedPrompts'), where('ownerId', '==', userId), where('projectId', '==', projectId))),
  ]);
  const batch = writeBatch(db);
  batch.delete(projectRef);
  batch.delete(doc(db, 'blueprints', `bp_${projectId}`));
  batch.delete(doc(db, 'projectWorkspaceState', `${userId}_${projectId}`));
  batch.delete(doc(db, 'repositoryScans', `${userId}_${projectId}`));
  batch.delete(doc(db, 'aiConversations', `${userId}_${projectId}`));
  roadmapSnap.docs.forEach((item) => batch.delete(item.ref));
  promptSnap.docs.forEach((item) => batch.delete(item.ref));
  await batch.commit();
}

/**
 * 5. Record Generated Prompts in generatedPrompts/{promptId}
 */
export async function recordGeneratedPrompt(
  userId: string,
  projectId: string,
  prompt: string,
  category: string,
  targetTool: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  try {
    const promptId = `${userId}_${Date.now()}`;
    const promptRef = doc(db, 'generatedPrompts', promptId);
    await setDoc(promptRef, {
      projectId,
      ownerId: userId,
      prompt,
      category,
      targetTool,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Error saving generated prompt to Firestore:', err);
  }
}
