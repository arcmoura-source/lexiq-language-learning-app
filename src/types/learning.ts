export type LanguageCode = 'fr-FR' | 'es-ES' | 'de-DE' | 'it-IT';

export interface VocabItem {
  id: string;
  word: string;
  translation: string;
  phonetic: string;
  partOfSpeech: 'expressão' | 'substantivo' | 'verbo' | 'adjetivo' | 'número' | 'pronome';
  example: string;
  exampleTranslation: string;
}

export interface GrammarTip {
  title: string;
  explanation: string;
  examples: Array<{
    french: string;
    portuguese: string;
  }>;
}

export type ExerciseType = 'multiple-choice' | 'listening' | 'fill-blank' | 'speaking';

export interface Exercise {
  id: string;
  type: ExerciseType;
  prompt: string;
  /** Texto em francês a ser lido em voz alta (para exercícios de audição, fala ou apoio) */
  audioText?: string;
  /** Guia fonético opcional para exercícios de fala */
  phoneticHint?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  xpReward: number;
  vocabulary: VocabItem[];
  grammarTip: GrammarTip;
  exercises: Exercise[];
}

export interface ModuleTest {
  id: string;
  title: string;
  description: string;
  passingScorePercent: number;
  xpReward: number;
  questions: Exercise[];
}

export interface CourseModule {
  id: string;
  order: number;
  cefrLevel: 'A1' | 'A2' | 'B1';
  title: string;
  description: string;
  accentColor: 'blue' | 'indigo' | 'rose' | 'emerald';
  lessons: Lesson[];
  moduleTest?: ModuleTest;
}

export interface LanguageCourse {
  id: string;
  name: string;
  nativeName: string;
  speechLang: LanguageCode;
  flag: string;
  available: boolean;
  description: string;
  modules: CourseModule[];
}

export type VoiceEngine = 'browser' | 'gemini';

export interface UserProgress {
  completedLessonIds: string[];
  completedModuleTestIds: string[];
  moduleTestScores: Record<string, number>;
  masteredWordIds: string[];
  xp: number;
  streakDays: number;
  lastStudyDate: string | null;
  voiceEngine: VoiceEngine;
  preferredVoiceURI: string | null;
  preferredGeminiVoice: string;
  speechRate: number;
  geminiApiKey?: string;
}
