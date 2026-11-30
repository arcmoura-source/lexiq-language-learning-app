import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Eye,
  List,
  RotateCw,
  Search,
  Snail,
  Volume2,
} from 'lucide-react';
import type { CourseModule, VocabItem } from '../types/learning';

interface VocabLibraryProps {
  modules: CourseModule[];
  masteredWordIds: string[];
  onToggleMastered: (wordId: string) => void;
  onSpeak: (text: string, customRate?: number) => void;
  speakingText: string | null;
}

interface EnrichedVocab extends VocabItem {
  moduleTitle: string;
  cefrLevel: string;
}

export function VocabLibrary({
  modules,
  masteredWordIds,
  onToggleMastered,
  onSpeak,
  speakingText,
}: VocabLibraryProps) {
  const [mode, setMode] = useState<'list' | 'train'>('list');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'mastered' | 'learning'>('all');
  const [cardIndex, setCardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const allWords = useMemo<EnrichedVocab[]>(() => {
    return modules.flatMap((mod) =>
      mod.lessons.flatMap((lesson) =>
        lesson.vocabulary.map((item) => ({
          ...item,
          moduleTitle: mod.title,
          cefrLevel: mod.cefrLevel,
        }))
      )
    );
  }, [modules]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allWords.filter((item) => {
      const isMastered = masteredWordIds.includes(item.id);
      if (filter === 'mastered' && !isMastered) return false;
      if (filter === 'learning' && isMastered) return false;
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.translation.toLowerCase().includes(q) ||
        item.moduleTitle.toLowerCase().includes(q)
      );
    });
  }, [allWords, filter, masteredWordIds, query]);

  const trainingDeck = useMemo(() => {
    const learningOnly = allWords.filter((w) => !masteredWordIds.includes(w.id));
    return learningOnly.length > 0 ? learningOnly : allWords;
  }, [allWords, masteredWordIds]);

  const safeIndex = trainingDeck.length > 0 ? cardIndex % trainingDeck.length : 0;
  const activeCard = trainingDeck[safeIndex];

  const goToCard = (nextIdx: number) => {
    if (trainingDeck.length === 0) return;
    const wrapped = (nextIdx + trainingDeck.length) % trainingDeck.length;
    setCardIndex(wrapped);
    setShowAnswer(false);
  };

  return (
    <div className="space-y-6">
      {/* Barra de modo + pesquisa/filtros */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Vocabulário & Expressões
            </h2>
            <p className="text-xs text-slate-500">
              Volta a ver todas as expressões do curso ou entra no modo treino com flashcards.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                mode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Rever Expressões
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('train');
                setCardIndex(0);
                setShowAnswer(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                mode === 'train' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" />
              Treinar ({trainingDeck.length})
            </button>
          </div>
        </div>

        {mode === 'list' && (
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar palavra em francês ou português..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: `Todas (${allWords.length})` },
                  { id: 'learning', label: 'A aprender' },
                  { id: 'mastered', label: `Dominadas (${masteredWordIds.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    filter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MODO TREINO (FLASHCARDS) */}
      {mode === 'train' && activeCard && (
        <div className="mx-auto max-w-xl space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              Cartão {safeIndex + 1} de {trainingDeck.length}
            </span>
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
              {activeCard.cefrLevel} • {activeCard.moduleTitle}
            </span>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
              {activeCard.partOfSpeech}
            </span>
            <h3 className="mt-2 font-display text-3xl font-bold text-slate-900 sm:text-4xl">
              {activeCard.word}
            </h3>
            <p className="mt-1 text-xs text-slate-400">/{activeCard.phonetic}/</p>

            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => onSpeak(activeCard.word)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  speakingText === activeCard.word
                    ? 'bg-blue-700 text-white'
                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                Ouvir em Francês
              </button>
              <button
                type="button"
                onClick={() => onSpeak(activeCard.word, 0.7)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <Snail className="h-4 w-4" />
                Lento
              </button>
            </div>

            {showAnswer ? (
              <div className="mt-6 space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-5 text-left">
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-blue-700 uppercase">
                    Significado
                  </p>
                  <p className="text-lg font-bold text-slate-900">{activeCard.translation}</p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-blue-100 pt-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{activeCard.example}</p>
                    <p className="text-xs text-slate-500">{activeCard.exampleTranslation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeak(activeCard.example)}
                    className="shrink-0 rounded-lg bg-white p-2 text-blue-700 shadow-2xs transition hover:bg-blue-100"
                    title="Ouvir frase de exemplo"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAnswer(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <Eye className="h-4 w-4" />
                Mostrar Tradução e Exemplo
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToCard(safeIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Anterior
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleMastered(activeCard.id);
                goToCard(safeIndex + 1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                masteredWordIds.includes(activeCard.id)
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {masteredWordIds.includes(activeCard.id) ? 'Já Dominada' : 'Já Sei Esta!'}
            </button>

            <button
              type="button"
              onClick={() => goToCard(safeIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCw className="h-4 w-4" />
              Próxima
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODO LISTA / REVER EXPRESSÕES */}
      {mode === 'list' && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((item) => {
              const isMastered = masteredWordIds.includes(item.id);
              const isPlayingWord = speakingText === item.word;
              const isPlayingExample = speakingText === item.example;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                            {item.cefrLevel}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            {item.partOfSpeech}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-bold text-slate-900">
                          {item.word}
                        </h3>
                        <p className="text-sm font-medium text-blue-700">{item.translation}</p>
                        <p className="mt-0.5 text-xs text-slate-400">Pronúncia: /{item.phonetic}/</p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSpeak(item.word)}
                          className={`rounded-xl p-2.5 transition ${
                            isPlayingWord
                              ? 'bg-blue-700 text-white ring-4 ring-blue-100'
                              : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          }`}
                          title="Ouvir pronúncia normal"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSpeak(item.word, 0.7)}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
                          title="Ouvir devagar"
                        >
                          <Snail className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{item.example}</p>
                        <p className="text-xs text-slate-500">{item.exampleTranslation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSpeak(item.example)}
                        className={`shrink-0 rounded-lg p-1.5 transition ${
                          isPlayingExample
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-500 hover:bg-slate-200 hover:text-slate-800'
                        }`}
                        title="Ouvir frase de exemplo"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[11px] text-slate-400">{item.moduleTitle}</span>
                    <button
                      type="button"
                      onClick={() => onToggleMastered(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        isMastered
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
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

          {filtered.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Nenhuma palavra encontrada para esta pesquisa.
            </div>
          )}
        </>
      )}
    </div>
  );
}
