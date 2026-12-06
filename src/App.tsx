import { useEffect, useMemo, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BookMarked,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cloud,
  CloudOff,
  Flame,
  Globe,
  GraduationCap,
  Home,
  LogOut,
  MessageCircle,
  Play,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { FrenchChat } from './components/FrenchChat';
import { LessonPlayer } from './components/LessonPlayer';
import { ModuleTestPlayer } from './components/ModuleTestPlayer';
import { SettingsModal } from './components/SettingsModal';
import { VocabLibrary } from './components/VocabLibrary';
import { AVAILABLE_COURSES, FRENCH_COURSE } from './data/frenchCourse';
import { auth, isFirebaseConfigured } from './firebase/config';
import { useSpeech } from './hooks/useSpeech';
import {
  calculateUpdatedStreak,
  DEFAULT_PROGRESS,
  loadUserProgress,
  saveUserProgress,
} from './services/progressService';
import type { CourseModule, Lesson, UserProgress } from './types/learning';

type ActiveTab = 'home' | 'vocabulary' | 'chat';

const MODULE_ACCENTS: Record<CourseModule['accentColor'], string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [progress, setProgress] = useState<UserProgress>(DEFAULT_PROGRESS);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [activeLesson, setActiveLesson] = useState<{
    module: CourseModule;
    lesson: Lesson;
  } | null>(null);
  const [activeModuleTest, setActiveModuleTest] = useState<CourseModule | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const course = FRENCH_COURSE;

  const speech = useSpeech({
    lang: course.speechLang,
    initialEngine: progress.voiceEngine,
    initialBrowserVoiceURI: progress.preferredVoiceURI,
    initialGeminiVoice: progress.preferredGeminiVoice,
    initialRate: progress.speechRate,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeLesson, activeModuleTest, activeTab]);

  // Subscrição à autenticação Firebase
  useEffect(() => {
    const applyLoaded = (loaded: UserProgress) => {
      setProgress(loaded);
      speech.setEngine(loaded.voiceEngine);
      if (loaded.preferredVoiceURI) speech.setSelectedVoiceURI(loaded.preferredVoiceURI);
      if (loaded.preferredGeminiVoice) speech.setSelectedGeminiVoice(loaded.preferredGeminiVoice);
      if (loaded.geminiApiKey) speech.setGeminiApiKey(loaded.geminiApiKey);
      speech.setRate(loaded.speechRate);
    };

    if (!auth || !isFirebaseConfigured) {
      loadUserProgress(null).then(applyLoaded);
      return;
    }

    void getRedirectResult(auth).catch((err) => {
      console.error('Erro no retorno do login Google:', err);
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      const loaded = await loadUserProgress(firebaseUser?.uid ?? null);
      applyLoaded(loaded);
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistProgress = (updater: (prev: UserProgress) => UserProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      void saveUserProgress(next, user?.uid ?? null);
      return next;
    });
  };

  const handleCompleteLesson = (lessonId: string, xpEarned: number) => {
    persistProgress((prev) => {
      const alreadyDone = prev.completedLessonIds.includes(lessonId);
      const streakUpdate = calculateUpdatedStreak(prev);
      return {
        ...prev,
        completedLessonIds: alreadyDone
          ? prev.completedLessonIds
          : [...prev.completedLessonIds, lessonId],
        xp: prev.xp + (alreadyDone ? Math.round(xpEarned * 0.25) : xpEarned),
        streakDays: streakUpdate.streakDays,
        lastStudyDate: streakUpdate.lastStudyDate,
      };
    });
  };

  const handleCompleteModuleTest = (
    testId: string,
    scorePercent: number,
    xpEarned: number
  ) => {
    persistProgress((prev) => {
      const alreadyPassed = prev.completedModuleTestIds.includes(testId);
      const passedNow = scorePercent >= 70;
      const streakUpdate = calculateUpdatedStreak(prev);
      const bestScore = Math.max(prev.moduleTestScores[testId] ?? 0, scorePercent);

      return {
        ...prev,
        completedModuleTestIds:
          passedNow && !alreadyPassed
            ? [...prev.completedModuleTestIds, testId]
            : prev.completedModuleTestIds,
        moduleTestScores: {
          ...prev.moduleTestScores,
          [testId]: bestScore,
        },
        xp: prev.xp + (alreadyPassed ? Math.round(xpEarned * 0.25) : xpEarned),
        streakDays: streakUpdate.streakDays,
        lastStudyDate: streakUpdate.lastStudyDate,
      };
    });
  };

  const handleToggleMastered = (wordId: string) => {
    persistProgress((prev) => {
      const exists = prev.masteredWordIds.includes(wordId);
      return {
        ...prev,
        masteredWordIds: exists
          ? prev.masteredWordIds.filter((id) => id !== wordId)
          : [...prev.masteredWordIds, wordId],
      };
    });
  };

  const handleSaveGeminiApiKey = (newKey: string) => {
    speech.setGeminiApiKey(newKey);
    persistProgress((prev) => ({
      ...prev,
      geminiApiKey: newKey.trim() || undefined,
    }));
  };

  const handleSelectGeminiVoice = (voiceId: string) => {
    speech.setSelectedGeminiVoice(voiceId);
    persistProgress((prev) => ({ ...prev, preferredGeminiVoice: voiceId }));
  };

  const handleChangeRate = (newRate: number) => {
    speech.setRate(newRate);
    persistProgress((prev) => ({ ...prev, speechRate: newRate }));
  };

  const stats = useMemo(() => {
    const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
    const totalWords = course.modules.reduce(
      (acc, m) => acc + m.lessons.reduce((lAcc, l) => lAcc + l.vocabulary.length, 0),
      0
    );
    const completedCount = progress.completedLessonIds.length;
    const percent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
    return { totalLessons, totalWords, completedCount, percent };
  }, [course.modules, progress.completedLessonIds.length]);

  const currentStep = useMemo(() => {
    for (const mod of course.modules) {
      const nextLesson = mod.lessons.find(
        (l) => !progress.completedLessonIds.includes(l.id)
      );
      if (nextLesson) {
        return { module: mod, lesson: nextLesson, allCompleted: false };
      }
    }
    const lastModule = course.modules[course.modules.length - 1];
    const lastLesson = lastModule.lessons[lastModule.lessons.length - 1];
    return { module: lastModule, lesson: lastLesson, allCompleted: true };
  }, [course.modules, progress.completedLessonIds]);

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Cabeçalho principal */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveLesson(null);
                setActiveModuleTest(null);
                setActiveTab('home');
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <GraduationCap className="h-8 w-8 text-blue-700" />
              <div>
                <span className="font-script block text-3xl leading-none font-bold text-blue-700">
                  Lexi
                </span>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700">
                  <span>{course.flag}</span>
                  <span>Curso de {course.name}</span>
                </div>
              </div>
            </button>
          </div>

          {/* Navegação central */}
          {!activeLesson && !activeModuleTest && (
            <nav className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:flex">
              {(
                [
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'vocabulary', label: 'Vocabulário', icon: BookMarked },
                  { id: 'chat', label: 'Chat Francês', icon: MessageCircle },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                    activeTab === id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </nav>
          )}

          {/* Estatísticas e Conta Firebase */}
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-3 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                <Flame className="h-3.5 w-3.5" />
                {progress.streakDays}d
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                <Trophy className="h-3.5 w-3.5" />
                {progress.xp} XP
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              title="Definições de voz"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Definições</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[140px] truncate text-xs font-medium text-slate-600 lg:inline">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  title="Terminar sessão"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sair
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                {isFirebaseConfigured ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-blue-600" />
                    Entrar
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-amber-500" />
                    Firebase
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Navegação mobile */}
        {!activeLesson && !activeModuleTest && (
          <div className="flex border-t border-slate-100 px-4 py-2 md:hidden">
            <div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'home', label: 'Home' },
                  { id: 'vocabulary', label: 'Vocabulário' },
                  { id: 'chat', label: 'Chat IA' },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {activeModuleTest && activeModuleTest.moduleTest ? (
          <ModuleTestPlayer
            module={activeModuleTest}
            test={activeModuleTest.moduleTest}
            onSpeak={speech.speak}
            onPrefetch={speech.prefetch}
            onCompleteTest={handleCompleteModuleTest}
            onExit={() => setActiveModuleTest(null)}
          />
        ) : activeLesson ? (
          <LessonPlayer
            module={activeLesson.module}
            lesson={activeLesson.lesson}
            masteredWordIds={progress.masteredWordIds}
            onToggleMastered={handleToggleMastered}
            onSpeak={speech.speak}
            onPrefetch={speech.prefetch}
            speakingText={speech.speakingText}
            onCompleteLesson={handleCompleteLesson}
            onExit={() => setActiveLesson(null)}
          />
        ) : (
          <div className="space-y-8">
            {/* Hero / Percurso Atual */}
            {activeTab === 'home' && (
              <>
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 p-6 text-white shadow-lg sm:p-8">
                  <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="max-w-2xl">
                      <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        Percurso Estruturado A1 → A2 • Áudio Nativo em Francês
                      </div>
                      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                        Bonjour ! Vamos aprender Francês.
                      </h1>
                      <p className="mt-2 text-sm leading-relaxed text-blue-100 sm:text-base">
                        {course.description}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveLesson({
                              module: currentStep.module,
                              lesson: currentStep.lesson,
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-blue-900 shadow-xs transition hover:bg-blue-50"
                        >
                          <Play className="h-4 w-4" />
                          {currentStep.allCompleted
                            ? 'Rever Última Aula'
                            : `Continuar: ${currentStep.lesson.title}`}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            speech.speak('Bonjour ! Bienvenue dans votre cours de français.')
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                        >
                          <Volume2 className="h-4 w-4" />
                          Ouvir Boas-Vindas
                        </button>
                      </div>
                      <p className="mt-3 text-xs font-medium text-blue-200">
                        Módulo atual: {currentStep.module.cefrLevel} • Módulo{' '}
                        {currentStep.module.order} — {currentStep.module.title}
                      </p>
                    </div>

                    {/* Cartão de progresso */}
                    <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xs">
                      <div className="flex items-center justify-between text-xs font-semibold text-blue-100">
                        <span>Progresso do Curso</span>
                        <span>{stats.percent}%</span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                          style={{ width: `${stats.percent}%` }}
                        />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                        <div className="rounded-xl bg-white/10 p-2.5">
                          <p className="text-lg font-bold">
                            {stats.completedCount}/{stats.totalLessons}
                          </p>
                          <p className="text-[11px] text-blue-100">Aulas feitas</p>
                        </div>
                        <div className="rounded-xl bg-white/10 p-2.5">
                          <p className="text-lg font-bold">
                            {progress.masteredWordIds.length}/{stats.totalWords}
                          </p>
                          <p className="text-[11px] text-blue-100">Palavras dominadas</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Lista de Módulos Estruturados */}
                <section className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-slate-900">
                        Módulos do Curso
                      </h2>
                      <p className="text-sm text-slate-500">
                        Segue a ordem sugerida ou escolhe o tema que queres praticar hoje.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {course.modules.map((mod) => {
                      const completedInModule = mod.lessons.filter((l) =>
                        progress.completedLessonIds.includes(l.id)
                      ).length;

                      return (
                        <div
                          key={mod.id}
                          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                            <div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-xs font-bold ${MODULE_ACCENTS[mod.accentColor]}`}
                                >
                                  Nível {mod.cefrLevel} • Módulo {mod.order}
                                </span>
                                <span className="text-xs font-semibold text-slate-400">
                                  {completedInModule}/{mod.lessons.length} concluídas
                                </span>
                              </div>
                              <h3 className="mt-1.5 font-display text-xl font-bold text-slate-900">
                                {mod.title}
                              </h3>
                              <p className="text-sm text-slate-500">{mod.description}</p>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {mod.lessons.map((lesson) => {
                              const isCompleted = progress.completedLessonIds.includes(lesson.id);

                              return (
                                <div
                                  key={lesson.id}
                                  className="flex flex-col justify-between gap-4 px-6 py-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center"
                                >
                                  <div className="flex items-start gap-4">
                                    <div
                                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold ${
                                        isCompleted
                                          ? 'bg-emerald-50 text-emerald-600'
                                          : 'bg-blue-50 text-blue-700'
                                      }`}
                                    >
                                      {isCompleted ? (
                                        <CheckCircle2 className="h-5 w-5" />
                                      ) : (
                                        <span>{lesson.order}</span>
                                      )}
                                    </div>
                                    <div>
                                      <h4 className="font-semibold text-slate-900">
                                        {lesson.title}
                                      </h4>
                                      <p className="text-sm text-slate-500">{lesson.subtitle}</p>
                                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                                        <span className="inline-flex items-center gap-1">
                                          <Clock className="h-3.5 w-3.5" />
                                          {lesson.durationMinutes} min
                                        </span>
                                        <span>{lesson.vocabulary.length} palavras com voz</span>
                                        <span className="font-semibold text-blue-600">
                                          +{lesson.xpReward} XP
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setActiveLesson({ module: mod, lesson })}
                                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                                      isCompleted
                                        ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                        : 'bg-blue-700 text-white shadow-xs hover:bg-blue-800'
                                    }`}
                                  >
                                    <Play className="h-4 w-4" />
                                    {isCompleted ? 'Rever Aula' : 'Começar Aula'}
                                  </button>
                                </div>
                              );
                            })}

                            {mod.moduleTest && (
                              <div className="flex flex-col justify-between gap-4 bg-indigo-50/40 px-6 py-4 sm:flex-row sm:items-center">
                                <div className="flex items-start gap-4">
                                  <div
                                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                      progress.completedModuleTestIds.includes(mod.moduleTest.id)
                                        ? 'bg-emerald-50 text-emerald-600'
                                        : 'bg-indigo-100 text-indigo-700'
                                    }`}
                                  >
                                    <ClipboardCheck className="h-5 w-5" />
                                  </div>
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="font-semibold text-slate-900">
                                        {mod.moduleTest.title}
                                      </h4>
                                      {progress.moduleTestScores[mod.moduleTest.id] !== undefined && (
                                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                          Melhor nota: {progress.moduleTestScores[mod.moduleTest.id]}%
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-slate-500">
                                      {mod.moduleTest.description}
                                    </p>
                                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                                      <span>{mod.moduleTest.questions.length} perguntas mistas</span>
                                      <span>Mínimo: {mod.moduleTest.passingScorePercent}%</span>
                                      <span className="font-semibold text-indigo-600">
                                        +{mod.moduleTest.xpReward} XP
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setActiveModuleTest(mod)}
                                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                                >
                                  <ClipboardCheck className="h-4 w-4" />
                                  {progress.completedModuleTestIds.includes(mod.moduleTest.id)
                                    ? 'Repetir Teste'
                                    : 'Fazer Teste'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Outras línguas (arquitetura escalável) */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Globe className="h-4 w-4 text-blue-700" />
                    Catálogo de Línguas
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    A plataforma está preparada para crescer com novos cursos além do Francês.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {AVAILABLE_COURSES.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-4 ${
                          c.available
                            ? 'border-blue-200 bg-blue-50/50'
                            : 'border-slate-100 bg-slate-50 opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{c.flag}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              c.available
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {c.available ? 'Ativo' : 'Em breve'}
                          </span>
                        </div>
                        <p className="mt-2 font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.nativeName}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {activeTab === 'vocabulary' && (
              <VocabLibrary
                modules={course.modules}
                masteredWordIds={progress.masteredWordIds}
                onToggleMastered={handleToggleMastered}
                onSpeak={speech.speak}
                speakingText={speech.speakingText}
              />
            )}

            {activeTab === 'chat' && (
              <FrenchChat
                currentModuleTitle={currentStep.module.title}
                onSpeak={speech.speak}
                onPrefetch={speech.prefetch}
                onOpenSettings={() => setIsSettingsOpen(true)}
                speakingText={speech.speakingText}
              />
            )}
          </div>
        )}
      </main>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        geminiApiKey={speech.geminiApiKey}
        isEnvKey={speech.isEnvKey}
        onSaveGeminiApiKey={handleSaveGeminiApiKey}
        geminiVoices={speech.geminiVoices}
        selectedGeminiVoice={speech.selectedGeminiVoice}
        onSelectGeminiVoice={handleSelectGeminiVoice}
        loadingGeminiVoices={speech.loadingGeminiVoices}
        onRefreshGeminiVoices={() => void speech.refreshGeminiVoices()}
        rate={speech.rate}
        onChangeRate={handleChangeRate}
        onTestVoice={speech.speak}
        isSpeaking={speech.isSpeaking}
        isGenerating={speech.isGenerating}
        errorMessage={speech.errorMessage}
      />
    </div>
  );
}

export default App;
