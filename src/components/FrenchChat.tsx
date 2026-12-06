import { useEffect, useRef, useState } from 'react';
import {
  Languages,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  Snail,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { sendFrenchChatMessage, type ChatMessage } from '../services/frenchChatService';

interface FrenchChatProps {
  currentModuleTitle?: string;
  onSpeak: (text: string, customRate?: number) => void;
  onPrefetch?: (texts: string[]) => void;
  onOpenSettings?: () => void;
  speakingText: string | null;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  frenchText: 'Bonjour ! Je suis Lexi, ton tuteur de français. Comment ça va aujourd’hui ?',
  portugueseTranslation:
    'Olá! Eu sou o Lexi, o teu tutor de francês. Como estás hoje?',
  feedback: null,
  createdAt: Date.now(),
};

const QUICK_PROMPTS = [
  { label: 'Apresentar-me', text: "Bonjour ! Je m'appelle Alex et j'apprends le français." },
  { label: 'Pedir um café', text: "Bonjour, je voudrais un café et un croissant, s'il vous plaît." },
  { label: 'Pedir direções', text: 'Excusez-moi, où est la station de métro ?' },
  { label: 'Falar da rotina', text: 'Le matin, je bois un café et je travaille.' },
];

export function FrenchChat({
  currentModuleTitle,
  onSpeak,
  onPrefetch,
  onOpenSettings,
  speakingText,
}: FrenchChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedTranslations, setRevealedTranslations] = useState<Record<string, boolean>>({});
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      frenchText: trimmed,
      createdAt: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setError(null);
    setLoading(true);

    try {
      const reply = await sendFrenchChatMessage(messages, trimmed, currentModuleTitle);
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        frenchText: reply.frenchReply,
        portugueseTranslation: reply.portugueseTranslation,
        feedback: reply.feedback,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      onPrefetch?.([reply.frenchReply]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível contactar o tutor IA. Tenta novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([{ ...INITIAL_MESSAGE, id: `welcome-${Date.now()}`, createdAt: Date.now() }]);
    setRevealedTranslations({});
    setError(null);
  };

  const toggleTranslation = (id: string) => {
    setRevealedTranslations((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
      {/* Cabeçalho do Chat */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Conversa em Francês com IA
            </h2>
            <p className="text-xs text-slate-500">
              Pratica livremente em francês — o Lexi responde, corrige com gentileza e lê em voz alta.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Nova Conversa
        </button>
      </div>

      {/* Sugestões rápidas */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-6 py-3">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
          <Sparkles className="h-3 w-3 text-blue-600" />
          Começar com:
        </span>
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => void handleSend(q.text)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Área de mensagens */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/40 p-6" style={{ minHeight: '380px', maxHeight: '520px' }}>
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const isPlaying = speakingText === msg.frenchText;
          const showTranslation = Boolean(revealedTranslations[msg.id]);

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-2xs sm:max-w-[75%] ${
                  isUser
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-900'
                }`}
              >
                <p className="leading-relaxed font-medium">{msg.frenchText}</p>

                {!isUser && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => onSpeak(msg.frenchText)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        isPlaying
                          ? 'bg-blue-700 text-white'
                          : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Ouvir
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeak(msg.frenchText, 0.75)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                      title="Ouvir mais devagar"
                    >
                      <Snail className="h-3 w-3" />
                      Lento
                    </button>
                    {msg.portugueseTranslation && (
                      <button
                        type="button"
                        onClick={() => toggleTranslation(msg.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                      >
                        <Languages className="h-3.5 w-3.5" />
                        {showTranslation ? 'Ocultar tradução' : 'Ver tradução'}
                      </button>
                    )}
                  </div>
                )}

                {!isUser && showTranslation && msg.portugueseTranslation && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {msg.portugueseTranslation}
                  </p>
                )}

                {!isUser && msg.feedback && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-bold">Dica: </span>
                    {msg.feedback}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              Lexi está a escrever em francês...
            </div>
          </div>
        )}

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <span>{error}</span>
            {onOpenSettings && error.toLowerCase().includes('api key') && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="rounded-lg bg-rose-700 px-3 py-1 font-semibold text-white transition hover:bg-rose-800"
              >
                Abrir Definições
              </button>
            )}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Caixa de envio */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-4"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escreve em francês (ex: Bonjour ! Comment allez-vous ?)"
          disabled={loading}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Enviar</span>
        </button>
      </form>
    </div>
  );
}
