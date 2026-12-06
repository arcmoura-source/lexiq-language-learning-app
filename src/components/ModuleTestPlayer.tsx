import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  RotateCcw,
  Snail,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { CourseModule, ModuleTest } from '../types/learning';

interface ModuleTestPlayerProps {
  module: CourseModule;
  test: ModuleTest;
  onSpeak: (text: string, customRate?: number) => void;
  onPrefetch?: (texts: string[]) => void;
  onCompleteTest: (testId: string, scorePercent: number, xpEarned: number) => void;
  onExit: () => void;
}

export function ModuleTestPlayer({
  module,
  test,
  onSpeak,
  onPrefetch,
  onCompleteTest,
  onExit,
}: ModuleTestPlayerProps) {
  const [questionIdx, setQuestionIdx] = useState(0);

  useEffect(() => {
    if (!onPrefetch) return;
    const audios = test.questions
      .map((q) => q.audioText)
      .filter((t): t is string => Boolean(t));
    onPrefetch(audios);
  }, [test, onPrefetch]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const total = test.questions.length;
  const current = test.questions[questionIdx];
  const progressPercent = finished
    ? 100
    : Math.round(((questionIdx + (hasChecked ? 1 : 0)) / Math.max(1, total)) * 100);

  const handleCheck = () => {
    if (!selectedOption || !current) return;
    if (selectedOption === current.correctAnswer) {
      setCorrectCount((c) => c + 1);
    }
    setHasChecked(true);
  };

  const handleNext = () => {
    if (questionIdx + 1 < total) {
      setQuestionIdx((i) => i + 1);
      setSelectedOption(null);
      setHasChecked(false);
    } else {
      const finalPercent = Math.round((correctCount / Math.max(1, total)) * 100);
      const passed = finalPercent >= test.passingScorePercent;
      onCompleteTest(test.id, finalPercent, passed ? test.xpReward : Math.round(test.xpReward * 0.25));
      setFinished(true);
    }
  };

  const handleRetry = () => {
    setQuestionIdx(0);
    setSelectedOption(null);
    setHasChecked(false);
    setCorrectCount(0);
    setFinished(false);
  };

  const finalPercent = Math.round((correctCount / Math.max(1, total)) * 100);
  const passed = finalPercent >= test.passingScorePercent;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Cabeçalho do Teste */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Percurso
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
            <ClipboardCheck className="h-3.5 w-3.5" />
            {module.cefrLevel} • Módulo {module.order}
          </span>
        </div>

        <div className="mt-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">{test.title}</h1>
          <p className="text-sm text-slate-500">{test.description}</p>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Progresso da Avaliação</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {!finished && current ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700">
              {current.type === 'listening' ? (
                <>
                  <Headphones className="h-3.5 w-3.5" />
                  Compreensão Auditiva
                </>
              ) : current.type === 'fill-blank' ? (
                'Completar a Frase'
              ) : (
                'Escolha Múltipla'
              )}
            </span>
            <span>
              Pergunta {questionIdx + 1} de {total}
            </span>
          </div>

          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 sm:text-2xl">
            {current.prompt}
          </h2>

          {current.audioText && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
              <button
                type="button"
                onClick={() => onSpeak(current.audioText!)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800"
              >
                <Volume2 className="h-4 w-4" />
                Ouvir em Francês
              </button>
              <button
                type="button"
                onClick={() => onSpeak(current.audioText!, 0.7)}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
              >
                <Snail className="h-4 w-4" />
                Ouvir Lento
              </button>
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {current.options.map((option) => {
              const isSelected = selectedOption === option;
              const isCorrectOption = option === current.correctAnswer;

              let buttonStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40';

              if (hasChecked) {
                if (isCorrectOption) {
                  buttonStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                } else if (isSelected && !isCorrectOption) {
                  buttonStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                } else {
                  buttonStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                }
              } else if (isSelected) {
                buttonStyle = 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-100';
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
                selectedOption === current.correctAnswer
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <p className="font-bold">
                {selectedOption === current.correctAnswer
                  ? 'Très bien ! Resposta correta.'
                  : `Resposta correta: "${current.correctAnswer}".`}
              </p>
              <p className="mt-1 opacity-90">{current.explanation}</p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            {!hasChecked ? (
              <button
                type="button"
                disabled={!selectedOption}
                onClick={handleCheck}
                className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Confirmar Resposta
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                {questionIdx + 1 < total ? 'Próxima Pergunta' : 'Ver Resultado Final'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              passed ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            <Award className="h-9 w-9" />
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900">
            {passed ? 'Bravo ! Módulo Aprovado' : 'Quase lá! Continua a praticar'}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Obtiveste <strong>{finalPercent}%</strong> ({correctCount} de {total} corretas).{' '}
            {passed
              ? `Superaste o mínimo de ${test.passingScorePercent}%!`
              : `Precisas de pelo menos ${test.passingScorePercent}% para aprovar este módulo.`}
          </p>

          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">Pontuação</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{finalPercent}%</p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-4">
              <p className="text-xs font-semibold text-indigo-700">XP Ganho</p>
              <p className="mt-1 text-2xl font-bold text-indigo-800">
                +{passed ? test.xpReward : Math.round(test.xpReward * 0.25)} XP
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Repetir Teste
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              Voltar ao Percurso
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
