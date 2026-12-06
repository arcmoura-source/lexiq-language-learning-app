import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import type { UserProgress } from '../types/learning';
import { getStoredGeminiApiKey, saveLocalGeminiApiKey } from './geminiTtsService';

const LOCAL_STORAGE_KEY = 'linguaflow_progress_fr_v1';

export const DEFAULT_PROGRESS: UserProgress = {
  completedLessonIds: [],
  completedModuleTestIds: [],
  moduleTestScores: {},
  masteredWordIds: [],
  xp: 0,
  streakDays: 1,
  lastStudyDate: null,
  voiceEngine: 'gemini',
  preferredVoiceURI: null,
  preferredGeminiVoice: 'Kore',
  speechRate: 0.95,
};

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadLocalProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const localKey = getStoredGeminiApiKey();
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      geminiApiKey: parsed.geminiApiKey || localKey || undefined,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds
        : [],
      completedModuleTestIds: Array.isArray(parsed.completedModuleTestIds)
        ? parsed.completedModuleTestIds
        : [],
      moduleTestScores:
        parsed.moduleTestScores && typeof parsed.moduleTestScores === 'object'
          ? parsed.moduleTestScores
          : {},
      masteredWordIds: Array.isArray(parsed.masteredWordIds)
        ? parsed.masteredWordIds
        : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveLocalProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignorar erros de quota do localStorage
  }
}

export async function loadUserProgress(uid?: string | null): Promise<UserProgress> {
  const local = loadLocalProgress();
  if (!uid || !db || !isFirebaseConfigured) {
    return local;
  }

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(
        userRef,
        {
          ...local,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return local;
    }

    const data = snap.data() as Partial<UserProgress>;
    const syncedKey = data.geminiApiKey || local.geminiApiKey || getStoredGeminiApiKey() || undefined;
    if (syncedKey) {
      saveLocalGeminiApiKey(syncedKey);
    }
    const merged: UserProgress = {
      ...DEFAULT_PROGRESS,
      ...data,
      geminiApiKey: syncedKey,
      completedLessonIds: Array.from(
        new Set([...(data.completedLessonIds ?? []), ...local.completedLessonIds])
      ),
      completedModuleTestIds: Array.from(
        new Set([...(data.completedModuleTestIds ?? []), ...local.completedModuleTestIds])
      ),
      moduleTestScores: {
        ...local.moduleTestScores,
        ...(data.moduleTestScores ?? {}),
      },
      masteredWordIds: Array.from(
        new Set([...(data.masteredWordIds ?? []), ...local.masteredWordIds])
      ),
      xp: Math.max(data.xp ?? 0, local.xp),
      streakDays: Math.max(data.streakDays ?? 1, local.streakDays),
    };
    saveLocalProgress(merged);
    if (!data.geminiApiKey && syncedKey) {
      await setDoc(
        userRef,
        {
          geminiApiKey: syncedKey,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return merged;
  } catch {
    return local;
  }
}

export async function saveUserProgress(
  progress: UserProgress,
  uid?: string | null
): Promise<void> {
  saveLocalProgress(progress);

  if (!uid || !db || !isFirebaseConfigured) {
    return;
  }

  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(
      userRef,
      {
        ...progress,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    console.error('Erro ao sincronizar progresso com o Firestore:', error);
  }
}

export function calculateUpdatedStreak(progress: UserProgress): {
  streakDays: number;
  lastStudyDate: string;
} {
  const today = getTodayIsoDate();
  if (progress.lastStudyDate === today) {
    return { streakDays: Math.max(1, progress.streakDays), lastStudyDate: today };
  }

  if (progress.lastStudyDate) {
    const last = new Date(`${progress.lastStudyDate}T00:00:00Z`);
    const now = new Date(`${today}T00:00:00Z`);
    const diffDays = Math.round((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      return { streakDays: progress.streakDays + 1, lastStudyDate: today };
    }
  }

  return { streakDays: 1, lastStudyDate: today };
}
