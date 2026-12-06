import { useState } from 'react';
import {
  Check,
  Gauge,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { isCloudTtsAvailable, type GeminiVoiceOption } from '../services/geminiTtsService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  geminiApiKey: string;
  isEnvKey: boolean;
  onSaveGeminiApiKey: (key: string) => void;
  geminiVoices: GeminiVoiceOption[];
  selectedGeminiVoice: string;
  onSelectGeminiVoice: (voiceId: string) => void;
  loadingGeminiVoices: boolean;
  onRefreshGeminiVoices: () => void;
  rate: number;
  onChangeRate: (rate: number) => void;
  onTestVoice: (text: string, customRate?: number) => void;
  isSpeaking: boolean;
  isGenerating: boolean;
  errorMessage: string | null;
}

export function SettingsModal({
  isOpen,
  onClose,
  geminiApiKey,
  isEnvKey,
  onSaveGeminiApiKey,
  geminiVoices,
  selectedGeminiVoice,
  onSelectGeminiVoice,
  loadingGeminiVoices,
  onRefreshGeminiVoices,
  rate,
  onChangeRate,
  onTestVoice,
  isSpeaking,
  isGenerating,
  errorMessage,
}: SettingsModalProps) {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKeyForm, setShowKeyForm] = useState(!geminiApiKey && !isEnvKey);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!isOpen) return null;

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiApiKey(keyInput);
    setSavedNotice(true);
    setShowKeyForm(false);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const frenchLibraryVoices = geminiVoices.filter((v) => v.category === 'french-library');
  const customAccountVoices = geminiVoices.filter((v) => v.category === 'custom');
  const prebuiltVoices = geminiVoices.filter((v) => v.category === 'prebuilt');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Fechar definições"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Settings className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Definições</h2>
            <p className="text-xs text-slate-500">
              Escolhe a tua voz francesa (Gemini fr-FR) e a velocidade de leitura.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            {errorMessage}
          </div>
        )}

        <div className="space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Voz em Francês (fr-FR)
              </label>
              <button
                type="button"
                onClick={onRefreshGeminiVoices}
                disabled={loadingGeminiVoices}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${loadingGeminiVoices ? 'animate-spin' : ''}`} />
                Atualizar vozes
              </button>
            </div>

            <select
              value={selectedGeminiVoice}
              onChange={(e) => onSelectGeminiVoice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            >
              {frenchLibraryVoices.length > 0 && (
                <optgroup label="Vozes Nativas Francesas (AI Studio)">
                  {frenchLibraryVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.lang ? `(${v.lang})` : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              {customAccountVoices.length > 0 && (
                <optgroup label="Vozes Personalizadas da Tua Conta">
                  {customAccountVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.lang ? `(${v.lang})` : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Vozes Gemini (pronúncia fr-FR)">
                {prebuiltVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.description}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                <Gauge className="h-3.5 w-3.5" />
                Velocidade de Reprodução
              </label>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                {rate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.2}
              step={0.05}
              value={Math.max(0.75, rate)}
              onChange={(e) => onChangeRate(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Pausado (0.75x)</span>
              <span>Normal (0.95x)</span>
              <span>Rápido (1.2x)</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-800">Testar pronúncia francesa</p>
                <p className="text-[11px] text-slate-500">
                  « Bonjour ! Bienvenue sur Lexi. »
                </p>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() =>
                  onTestVoice(
                    'Bonjour ! Bienvenue sur Lexi. Ensemble, nous allons apprendre le français.'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                )}
                {isGenerating ? 'A gerar...' : 'Ouvir'}
              </button>
            </div>
          </div>

          {!isEnvKey && !isCloudTtsAvailable() && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  {geminiApiKey ? (
                    <>
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span>
                        Chave Google AI Studio:{' '}
                        <span className="text-emerald-700">
                          {savedNotice ? 'Guardada!' : 'Ativa neste dispositivo'}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4 text-amber-600" />
                      <span className="text-amber-800">
                        Chave Google AI Studio em falta neste dispositivo
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setKeyInput(geminiApiKey);
                    setShowKeyForm((v) => !v);
                  }}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  {showKeyForm ? 'Fechar' : geminiApiKey ? 'Alterar' : 'Configurar'}
                </button>
              </div>

              {showKeyForm && (
                <form onSubmit={handleSaveKey} className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Cola a tua chave API (AIza...)"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Guardar
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Volume2 className="h-4 w-4" />
            Guardar e Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
