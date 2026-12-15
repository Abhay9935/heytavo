import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';

export interface DeveloperProfileData {
  fullName: string;
  photoUrl: string;
  headline: string;
  bio: string;
  role: string;
  organization: string;
  city: string;
  country: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  resumeUrl: string;
  focusAreas: string[];
  programmingLanguages: string[];
  techStack: string[];
}

export interface DeveloperPreferences {
  motion: boolean;
  notifications: boolean;
  aiHints: boolean;
  privateProfile: boolean;
  defaultCopilotMode: 'guided' | 'normal' | 'expert';
  compactNavigation: boolean;
  theme: 'dark' | 'light' | 'system';
  accentColor: 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose';
  fontScale: 'small' | 'medium' | 'large';
  reducedAnimations: boolean;
  comfortableLayout: boolean;
  beginnerExplanation: boolean;
  codeDetail: 'concise' | 'balanced' | 'detailed';
  confirmMajorChanges: boolean;
  autoSecurityWarnings: boolean;
  aiResponseLanguage: string;
  preferredProgrammingLanguage: string;
  preferredStack: string;
  preferFreeTools: boolean;
  notificationImportant: boolean;
  notificationSecurityAlerts: boolean;
  notificationAccountNotices: boolean;
  notificationProjectActivity: boolean;
  notificationRoadmap: boolean;
  notificationLearning: boolean;
  notificationPractice: boolean;
  notificationAchievements: boolean;
  notificationProductUpdates: boolean;
  notificationDeployment: boolean;
  notificationAiSuggestions: boolean;
  /** Legacy master email toggle retained for backward compatibility; new channel-specific fields below are authoritative. */
  emailNotifications: boolean;
  emailImportant: boolean;
  emailSecurity: boolean;
  emailAccount: boolean;
  emailProject: boolean;
  emailLearning: boolean;
  emailProductUpdates: boolean;
  emailAchievements: boolean;
  emailDigest: 'never' | 'daily' | 'weekly';
  operatingSystem: 'auto' | 'macOS' | 'Windows' | 'Linux' | 'Android' | 'iOS';
  timezone: string;
  interfaceLanguage: string;
  publicAchievements: boolean;
  publicProjects: boolean;
  publicCodingStats: boolean;
  allowActivityAnalytics: boolean;
  defaultProjectType: string;
  defaultFramework: string;
  defaultBackend: string;
  defaultDatabase: string;
  defaultDeployment: string;
  packageManager: 'npm' | 'pnpm' | 'yarn';
  preferredEditor: string;
  autoSaveDrafts: boolean;
  defaultProjectVisibility: 'private' | 'public';
  aiBudget: 'Free Only' | 'Freemium' | 'Paid' | 'Open Source' | 'Any';
  aiPlatformPreference: string;
  preferLocalAI: boolean;
  aiPrivacyPreference: 'standard' | 'privacy-first' | 'local-only';
  preferredCodingAssistant: string;
  preferredDesignTool: string;
  preferredDeploymentTool: string;
  practiceDifficulty: 'adaptive' | 'easy' | 'medium' | 'hard';
  dailyPracticeGoal: number;
  showPracticeHints: boolean;
  weakTopicRecommendations: boolean;
}

export const defaultDeveloperProfile: DeveloperProfileData = {
  fullName: '', photoUrl: '', headline: '', bio: '', role: '', organization: '', city: '', country: '',
  githubUrl: '', linkedinUrl: '', portfolioUrl: '', resumeUrl: '', focusAreas: [], programmingLanguages: [], techStack: [],
};

export const defaultDeveloperPreferences: DeveloperPreferences = {
  motion: true,
  notifications: true,
  aiHints: true,
  privateProfile: false,
  defaultCopilotMode: 'guided',
  compactNavigation: false,
  theme: 'dark',
  accentColor: 'violet',
  fontScale: 'medium',
  reducedAnimations: false,
  comfortableLayout: true,
  beginnerExplanation: true,
  codeDetail: 'balanced',
  confirmMajorChanges: true,
  autoSecurityWarnings: true,
  aiResponseLanguage: 'English',
  preferredProgrammingLanguage: 'JavaScript / TypeScript',
  preferredStack: 'React + Firebase',
  preferFreeTools: true,
  notificationImportant: true,
  notificationSecurityAlerts: true,
  notificationAccountNotices: true,
  notificationProjectActivity: true,
  notificationRoadmap: true,
  notificationLearning: true,
  notificationPractice: true,
  notificationAchievements: true,
  notificationProductUpdates: true,
  notificationDeployment: true,
  notificationAiSuggestions: true,
  emailNotifications: false,
  emailImportant: true,
  emailSecurity: true,
  emailAccount: true,
  emailProject: true,
  emailLearning: false,
  emailProductUpdates: false,
  emailAchievements: false,
  emailDigest: 'never',
  operatingSystem: 'auto',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  interfaceLanguage: 'English',
  publicAchievements: false,
  publicProjects: false,
  publicCodingStats: false,
  allowActivityAnalytics: true,
  defaultProjectType: 'Web App',
  defaultFramework: 'React + Vite',
  defaultBackend: 'Node.js / Firebase Functions',
  defaultDatabase: 'Cloud Firestore',
  defaultDeployment: 'Firebase Hosting / Vercel',
  packageManager: 'npm',
  preferredEditor: 'VS Code',
  autoSaveDrafts: true,
  defaultProjectVisibility: 'private',
  aiBudget: 'Free Only',
  aiPlatformPreference: 'Web + macOS',
  preferLocalAI: false,
  aiPrivacyPreference: 'standard',
  preferredCodingAssistant: 'HeyTavo',
  preferredDesignTool: 'Figma',
  preferredDeploymentTool: 'Firebase / Vercel',
  practiceDifficulty: 'adaptive',
  dailyPracticeGoal: 3,
  showPracticeHints: true,
  weakTopicRecommendations: true,
};

const text = (value: unknown, max: number) => String(value || '').trim().slice(0, max);
const list = (value: unknown, maxItems = 16) => Array.isArray(value) ? value.map((item) => text(item, 60)).filter(Boolean).slice(0, maxItems) : [];
const choice = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => allowed.includes(value as T) ? value as T : fallback;

export async function getDeveloperProfile(userId: string): Promise<DeveloperProfileData> {
  if (!isFirebaseConfigured || !db) return { ...defaultDeveloperProfile };
  const snap = await getDoc(doc(db, 'users', userId));
  const data = snap.data() as any;
  const profile = data?.developerProfile || {};
  return {
    fullName: text(profile.fullName || data?.displayName, 100), photoUrl: text(profile.photoUrl || data?.photoURL, 500),
    headline: text(profile.headline, 120), bio: text(profile.bio, 800), role: text(profile.role, 80), organization: text(profile.organization, 120),
    city: text(profile.city, 80), country: text(profile.country, 80), githubUrl: text(profile.githubUrl, 300), linkedinUrl: text(profile.linkedinUrl, 300),
    portfolioUrl: text(profile.portfolioUrl, 300), resumeUrl: text(profile.resumeUrl, 300), focusAreas: list(profile.focusAreas, 12),
    programmingLanguages: list(profile.programmingLanguages, 16), techStack: list(profile.techStack, 20),
  };
}

export async function saveDeveloperProfile(userId: string, profile: DeveloperProfileData): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, 'users', userId), {
    developerProfile: {
      fullName: text(profile.fullName, 100), photoUrl: text(profile.photoUrl, 500), headline: text(profile.headline, 120), bio: text(profile.bio, 800),
      role: text(profile.role, 80), organization: text(profile.organization, 120), city: text(profile.city, 80), country: text(profile.country, 80),
      githubUrl: text(profile.githubUrl, 300), linkedinUrl: text(profile.linkedinUrl, 300), portfolioUrl: text(profile.portfolioUrl, 300), resumeUrl: text(profile.resumeUrl, 300),
      focusAreas: list(profile.focusAreas, 12), programmingLanguages: list(profile.programmingLanguages, 16), techStack: list(profile.techStack, 20),
    },
    profileUpdatedAt: serverTimestamp(),
  }, { merge: true });
}

export function watchActivityPreference(userId: string, onChange: (enabled: boolean) => void) {
  if (!isFirebaseConfigured || !db) {
    onChange(false);
    return () => {};
  }
  return onSnapshot(doc(db, 'users', userId), { includeMetadataChanges: true }, snapshot => {
    const saved = snapshot.data()?.preferences?.allowActivityAnalytics;
    // Never re-enable from an unconfirmed cache entry or a pending local edit.
    onChange(!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites &&
      (saved === true || (saved === undefined && defaultDeveloperPreferences.allowActivityAnalytics)));
  }, () => onChange(false));
}

export async function getDeveloperPreferences(userId: string): Promise<DeveloperPreferences> {
  if (!isFirebaseConfigured || !db) return { ...defaultDeveloperPreferences };
  const snap = await getDoc(doc(db, 'users', userId));
  const prefs = (snap.data() as any)?.preferences || {};
  return {
    ...defaultDeveloperPreferences,
    ...prefs,
    motion: prefs.motion !== false,
    notifications: prefs.notifications !== false,
    aiHints: prefs.aiHints !== false,
    privateProfile: prefs.privateProfile === true,
    compactNavigation: prefs.compactNavigation === true,
    reducedAnimations: prefs.reducedAnimations === true,
    comfortableLayout: prefs.comfortableLayout !== false,
    beginnerExplanation: prefs.beginnerExplanation !== false,
    confirmMajorChanges: prefs.confirmMajorChanges !== false,
    autoSecurityWarnings: prefs.autoSecurityWarnings !== false,
    preferFreeTools: prefs.preferFreeTools !== false,
    notificationImportant: prefs.notificationImportant !== false,
    notificationSecurityAlerts: prefs.notificationSecurityAlerts !== false,
    notificationAccountNotices: prefs.notificationAccountNotices !== false,
    notificationProjectActivity: prefs.notificationProjectActivity !== false,
    notificationRoadmap: prefs.notificationRoadmap !== false,
    notificationLearning: prefs.notificationLearning !== false,
    notificationPractice: prefs.notificationPractice !== false,
    notificationAchievements: prefs.notificationAchievements !== false,
    notificationProductUpdates: prefs.notificationProductUpdates !== false,
    notificationDeployment: prefs.notificationDeployment !== false,
    notificationAiSuggestions: prefs.notificationAiSuggestions !== false,
    emailNotifications: prefs.emailNotifications === true,
    emailImportant: prefs.emailImportant !== false,
    emailSecurity: prefs.emailSecurity !== false,
    emailAccount: prefs.emailAccount !== false,
    emailProject: prefs.emailProject !== false,
    emailLearning: prefs.emailLearning === true,
    emailProductUpdates: prefs.emailProductUpdates === true,
    emailAchievements: prefs.emailAchievements === true,
    autoSaveDrafts: prefs.autoSaveDrafts !== false,
    allowActivityAnalytics: prefs.allowActivityAnalytics !== false,
    showPracticeHints: prefs.showPracticeHints !== false,
    weakTopicRecommendations: prefs.weakTopicRecommendations !== false,
    defaultCopilotMode: choice(prefs.defaultCopilotMode, ['guided','normal','expert'] as const, 'guided'),
    theme: choice(prefs.theme, ['dark','light','system'] as const, defaultDeveloperPreferences.theme),
    accentColor: choice(prefs.accentColor, ['violet','cyan','emerald','amber','rose'] as const, defaultDeveloperPreferences.accentColor),
    fontScale: choice(prefs.fontScale, ['small','medium','large'] as const, 'medium'),
    codeDetail: choice(prefs.codeDetail, ['concise','balanced','detailed'] as const, 'balanced'),
    operatingSystem: choice(prefs.operatingSystem, ['auto','macOS','Windows','Linux','Android','iOS'] as const, 'auto'),
    packageManager: choice(prefs.packageManager, ['npm','pnpm','yarn'] as const, 'npm'),
    defaultProjectVisibility: choice(prefs.defaultProjectVisibility, ['private','public'] as const, 'private'),
    aiBudget: choice(prefs.aiBudget, ['Free Only','Freemium','Paid','Open Source','Any'] as const, 'Free Only'),
    aiPrivacyPreference: choice(prefs.aiPrivacyPreference, ['standard','privacy-first','local-only'] as const, 'standard'),
    practiceDifficulty: choice(prefs.practiceDifficulty, ['adaptive','easy','medium','hard'] as const, 'adaptive'),
    emailDigest: choice(prefs.emailDigest, ['never','daily','weekly'] as const, 'never'),
    dailyPracticeGoal: Math.max(1, Math.min(50, Number(prefs.dailyPracticeGoal || 3))),
    timezone: text(prefs.timezone || defaultDeveloperPreferences.timezone, 80),
    interfaceLanguage: text(prefs.interfaceLanguage || 'English', 40),
    aiResponseLanguage: text(prefs.aiResponseLanguage || 'English', 40),
    preferredProgrammingLanguage: text(prefs.preferredProgrammingLanguage || defaultDeveloperPreferences.preferredProgrammingLanguage, 80),
    preferredStack: text(prefs.preferredStack || defaultDeveloperPreferences.preferredStack, 100),
    defaultProjectType: text(prefs.defaultProjectType || defaultDeveloperPreferences.defaultProjectType, 80),
    defaultFramework: text(prefs.defaultFramework || defaultDeveloperPreferences.defaultFramework, 100),
    defaultBackend: text(prefs.defaultBackend || defaultDeveloperPreferences.defaultBackend, 100),
    defaultDatabase: text(prefs.defaultDatabase || defaultDeveloperPreferences.defaultDatabase, 100),
    defaultDeployment: text(prefs.defaultDeployment || defaultDeveloperPreferences.defaultDeployment, 100),
    preferredEditor: text(prefs.preferredEditor || defaultDeveloperPreferences.preferredEditor, 80),
    aiPlatformPreference: text(prefs.aiPlatformPreference || defaultDeveloperPreferences.aiPlatformPreference, 80),
    preferredCodingAssistant: text(prefs.preferredCodingAssistant || 'HeyTavo', 80),
    preferredDesignTool: text(prefs.preferredDesignTool || 'Figma', 80),
    preferredDeploymentTool: text(prefs.preferredDeploymentTool || defaultDeveloperPreferences.preferredDeploymentTool, 80),
  };
}

export async function saveDeveloperPreferences(userId: string, preferences: DeveloperPreferences): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, 'users', userId), { preferences, preferencesUpdatedAt: serverTimestamp() }, { merge: true });
}
