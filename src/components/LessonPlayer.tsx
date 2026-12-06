import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Headphones,
  Lightbulb,
  Loader2,
  Mic,
  RotateCcw,
  Snail,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  evaluateFrenchPronunciation,
  type PronunciationEvaluation,
} from '../services/pronunciationService';
import type { CourseModule, Lesson } from '../types/learning';

interface LessonPlayerProps {
  module: CourseModule;
  lesson: Lesson;
  masteredWordIds: string[];
  onToggleMastered: (wordId: string) => void;
  onSpeak: (text: string, customRate?: number) => void;
  onPrefetch?: (texts: string[]) => void;
  speakingText: string | null;
  onCompleteLesson: (lessonId: string, xpEarned: number) => void;
  onExit: () => void;
}

type Stage = 'vocab' | 'grammar' | 'practice' | 'summary';

export function LessonPlayer({
  module,
  lesson,
  masteredWordIds,
  onToggleMastered,
  onSpeak,
  onPrefetch,
  speakingText,
  onCompleteLesson,
  onExit,
}: LessonPlayerProps) {
  const [stage, setStage] = useState<Stage>('vocab');

  useEffect(() => {
    if (!onPrefetch) return;
    const words = lesson.vocabulary.map((v) => v.word);
    const exerciseAudios = lesson.exercises
      .map((e) => e.audioText)
      .filter((t): t is string => Boolean(t));
    onPrefetch([...words, ...exerciseAudios]);
  }, [lesson, onPrefetch]);
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  // Estado para exercícios de fala / pronúncia
  const [isRecording, setIsRecording] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [speechEval, setSpeechEval] = useState<PronunciationEvaluation | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const currentExercise = lesson.exercises[exerciseIdx];
  const totalExercises = lesson.exercises.length;

  const progressPercent =
    stage === 'vocab'
      ? 25
      : stage === 'grammar'
      ? 50
      : stage === 'practice'
      ? 50 + Math.round(((exerciseIdx + (hasChecked ? 1 : 0)) / Math.max(1, totalExercises)) * 50)
      : 100;

  const handleCheckAnswer = () => {
    if (!selectedOption || !currentExercise) return;
    const isCorrect = selectedOption === currentExercise.correctAnswer;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    }
    setHasChecked(true);
  };

  const resetSpeakingState = () => {
    setIsRecording(false);
    setIsEvaluating(false);
    setSpeechEval(null);
    setSpeechError(null);
  };

  const handleStartRecording = async () => {
    if (!currentExercise?.audioText || isRecording || isEvaluating) return;
    setSpeechError(null);
    setSpeechEval(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSpeechError('O teu navegador não suporta gravação de microfone.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (blob.size < 200) {
          setSpeechError('Áudio demasiado curto. Tenta falar um pouco mais alto perto do microfone.');
          return;
        }

        setIsEvaluating(true);
        try {
          const result = await evaluateFrenchPronunciation(blob, currentExercise.audioText!);
          setSpeechEval(result);
          if (result.passed && !hasChecked) {
            setCorrectCount((c) => c + 1);
          }
          setHasChecked(true);
        } catch (err) {
          setSpeechError(
            err instanceof Error
              ? err.message
              : 'Não foi possível avaliar a tua pronúncia agora.'
          );
        } finally {
          setIsEvaluating(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setSpeechError('Permissão do microfone recusada. Ativa o microfone nas definições do navegador.');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleNextExercise = () => {
    if (exerciseIdx + 1 < totalExercises) {
      setExerciseIdx((i) => i + 1);
      setSelectedOption(null);
      setHasChecked(false);
      resetSpeakingState();
    } else {
      onCompleteLesson(lesson.id, lesson.xpReward);
      setStage('summary');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Barra superior da aula */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar aos Módulos
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
              {module.cefrLevel} • Módulo {module.order}
            </span>
            <span>Aula {lesson.order}</span>
          </div>
        </div>

        <div className="mt-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">{lesson.title}</h1>
          <p className="text-sm text-slate-500">{lesson.subtitle}</p>
        </div>

        {/* Indicador de etapas */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className={stage === 'vocab' ? 'text-blue-700' : ''}>1. Vocabulário & Voz</span>
            <span className={stage === 'grammar' ? 'text-blue-700' : ''}>2. Gramática</span>
            <span className={stage === 'practice' ? 'text-blue-700' : ''}>3. Prática Interativa</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-700 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* ETAPA 1: VOCABULÁRIO E PRONÚNCIA */}
      {stage === 'vocab' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <BookOpen className="h-4 w-4 text-blue-700" />
              Clica no ícone de som para ouvir cada palavra em francês
            </div>
            <span className="text-xs text-slate-500">{lesson.vocabulary.length} expressões</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {lesson.vocabulary.map((item) => {
              const isMastered = masteredWordIds.includes(item.id);
              const isPlaying = speakingText === item.word;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                          {item.partOfSpeech}
                        </span>
                        <h3 className="mt-0.5 font-display text-2xl font-bold text-slate-900">
                          {item.word}
                        </h3>
                        <p className="text-sm font-semibold text-blue-700">{item.translation}</p>
                        <p className="mt-1 text-xs text-slate-400">/{item.phonetic}/</p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSpeak(item.word)}
                          className={`rounded-xl p-2.5 transition ${
                            isPlaying
                              ? 'bg-blue-700 text-white ring-4 ring-blue-100'
                              : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          }`}
                          title="Ouvir pronúncia normal"
                        >
                          <Volume2 className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSpeak(item.word, 0.65)}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
                          title="Ouvir em velocidade lenta (0.65x)"
                        >
                          <Snail className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{item.example}</p>
                        <p className="text-xs text-slate-500">{item.exampleTranslation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSpeak(item.example)}
                        className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
                        title="Ouvir exemplo"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onToggleMastered(item.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        isMastered
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isMastered ? 'Dominada' : 'Marcar dominada'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStage('grammar')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
            >
              Seguir para Dica de Gramática
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ETAPA 2: GRAMÁTICA & CULTURA */}
      {stage === 'grammar' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Lightbulb className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xs font-bold tracking-wide text-amber-600 uppercase">
                Nota de Gramática
              </span>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {lesson.grammarTip.title}
              </h2>
            </div>
          </div>

          <p className="mt-5 text-base leading-relaxed text-slate-700">
            {lesson.grammarTip.explanation}
          </p>

          <div className="mt-6 space-y-3">
            <h3 className="text-xs font-bold tracking-wide text-slate-400 uppercase">
              Exemplos com Áudio
            </h3>
            {lesson.grammarTip.examples.map((ex) => (
              <div
                key={ex.french}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">{ex.french}</p>
                  <p className="text-sm text-slate-500">{ex.portuguese}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(ex.french)}
                    className="rounded-xl bg-blue-600 p-2.5 text-white transition hover:bg-blue-700"
                    title="Ouvir normal"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(ex.french, 0.65)}
                    className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-100"
                    title="Ouvir devagar"
                  >
                    <Snail className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStage('vocab')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Rever Vocabulário
            </button>
            <button
              type="button"
              onClick={() => setStage('practice')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
            >
              Iniciar Prática ({totalExercises} exercícios)
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ETAPA 3: PRÁTICA INTERATIVA */}
      {stage === 'practice' && currentExercise && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">
              {currentExercise.type === 'speaking' ? (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  Prática Oral (Avaliação IA)
                </>
              ) : currentExercise.type === 'listening' ? (
                <>
                  <Headphones className="h-3.5 w-3.5" />
                  Compreensão Auditiva
                </>
              ) : currentExercise.type === 'fill-blank' ? (
                'Completar a Frase'
              ) : (
                'Escolha Múltipla'
              )}
            </span>
            <span>
              Exercício {exerciseIdx + 1} de {totalExercises}
            </span>
          </div>

          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 sm:text-2xl">
            {currentExercise.prompt}
          </h2>

          {currentExercise.audioText && currentExercise.type !== 'speaking' && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
              <button
                type="button"
                onClick={() => onSpeak(currentExercise.audioText!)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
              >
                <Volume2 className="h-4 w-4" />
                Ouvir em Francês
              </button>
              <button
                type="button"
                onClick={() => onSpeak(currentExercise.audioText!, 0.65)}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
              >
                <Snail className="h-4 w-4" />
                Ouvir Lento
              </button>
              {currentExercise.type !== 'listening' && (
                <span className="text-xs text-slate-500">
                  Dica: ouve a pronúncia para treinar o ouvido.
                </span>
              )}
            </div>
          )}

          {currentExercise.type === 'speaking' ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-6 text-center">
                <p className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                  « {currentExercise.audioText} »
                </p>
                {currentExercise.phoneticHint && (
                  <p className="mt-1.5 text-sm text-slate-500">
                    /{currentExercise.phoneticHint}/
                  </p>
                )}

                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(currentExercise.audioText!)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-blue-700 shadow-2xs ring-1 ring-blue-200 transition hover:bg-blue-50"
                  >
                    <Volume2 className="h-4 w-4" />
                    Ouvir Modelo Nativo
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(currentExercise.audioText!, 0.7)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-2xs ring-1 ring-slate-200 transition hover:bg-slate-50"
                  >
                    <Snail className="h-4 w-4" />
                    Ouvir Lento
                  </button>
                </div>

                <div className="mt-6 flex justify-center">
                  {!isRecording ? (
                    <button
                      type="button"
                      disabled={isEvaluating}
                      onClick={() => void handleStartRecording()}
                      className="inline-flex items-center gap-2.5 rounded-2xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
                    >
                      {isEvaluating ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          A avaliar a tua pronúncia...
                        </>
                      ) : (
                        <>
                          <Mic className="h-5 w-5" />
                          {speechEval ? 'Gravar Nova Tentativa' : 'Gravar a Minha Voz'}
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="inline-flex items-center gap-2.5 rounded-2xl bg-rose-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm ring-4 ring-rose-100 transition hover:bg-rose-700"
                    >
                      <Square className="h-4 w-4 fill-current" />
                      Parar e Avaliar
                    </button>
                  )}
                </div>

                {isRecording && (
                  <p className="mt-2.5 text-xs font-semibold text-rose-600 animate-pulse">
                    Microfone ativo — diz a frase em francês e toca em "Parar e Avaliar".
                  </p>
                )}
              </div>

              {speechError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {speechError}
                </div>
              )}

              {speechEval && (
                <div
                  className={`rounded-2xl border p-5 text-sm ${
                    speechEval.passed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      {speechEval.passed
                        ? 'Très bien ! Boa pronúncia francesa.'
                        : 'Bom esforço! Podes melhorar um pouco mais.'}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                        speechEval.passed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-600 text-white'
                      }`}
                    >
                      Pontuação: {speechEval.score}%
                    </span>
                  </div>

                  <p className="mt-2 text-xs opacity-80">
                    <strong>O que ouvi:</strong> « {speechEval.heardText} »
                  </p>
                  <p className="mt-2 leading-relaxed">{speechEval.feedback}</p>
                  <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs">
                    <strong>Dica prática:</strong> {speechEval.tip}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                {speechEval && (
                  <button
                    type="button"
                    onClick={() => {
                      resetSpeakingState();
                      void handleStartRecording();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Repetir
                  </button>
                )}
                {hasChecked && (
                  <button
                    type="button"
                    onClick={handleNextExercise}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    {exerciseIdx + 1 < totalExercises ? 'Próximo Exercício' : 'Concluir Aula'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {currentExercise.options.map((option) => {
                  const isSelected = selectedOption === option;
                  const isCorrectOption = option === currentExercise.correctAnswer;

                  let buttonStyle =
                    'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40';

                  if (hasChecked) {
                    if (isCorrectOption) {
                      buttonStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                    } else if (isSelected && !isCorrectOption) {
                      buttonStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                    } else {
                      buttonStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                    }
                  } else if (isSelected) {
                    buttonStyle = 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-100';
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={hasChecked}
                      onClick={() => setSelectedOption(option)}
                      className={`flex items-center justify-between rounded-xl border-2 px-4 py-3.5 text-left text-sm font-semibold transition ${buttonStyle}`}
                    >
                      <span>{option}</span>
                      {hasChecked && isCorrectOption && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      )}
                      {hasChecked && isSelected && !isCorrectOption && (
                        <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                      )}
                    </button>
                  );
                })}
              </div>

              {hasChecked && (
                <div
                  className={`mt-5 rounded-xl border p-4 text-sm ${
                    selectedOption === currentExercise.correctAnswer
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  <p className="font-bold">
                    {selectedOption === currentExercise.correctAnswer
                      ? 'Très bien ! Resposta correta.'
                      : `Quase! A resposta correta é "${currentExercise.correctAnswer}".`}
                  </p>
                  <p className="mt-1 opacity-90">{currentExercise.explanation}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                {!hasChecked ? (
                  <button
                    type="button"
                    disabled={!selectedOption}
                    onClick={handleCheckAnswer}
                    className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Verificar Resposta
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextExercise}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    {exerciseIdx + 1 < totalExercises ? 'Próximo Exercício' : 'Concluir Aula'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ETAPA 4: RESUMO DE CONCLUSÃO */}
      {stage === 'summary' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Award className="h-9 w-9" />
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900">
            Félicitations ! Aula Concluída
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Completaste <strong>{lesson.title}</strong> e ganhaste{' '}
            <strong className="text-blue-700">+{lesson.xpReward} XP</strong>.
          </p>

          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">Acertos na Prática</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {correctCount}/{totalExercises}
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 p-4">
              <p className="text-xs font-semibold text-blue-700">Recompensa</p>
              <p className="mt-1 text-2xl font-bold text-blue-800">+{lesson.xpReward} XP</p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onSpeak('Félicitations ! Vous avez terminé la leçon.')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Volume2 className="h-4 w-4 text-blue-700" />
              Ouvir Parabéns em Francês
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              Voltar aos Módulos
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
