import { useState } from 'react';
import {
  Check,
  Gauge,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { GeminiVoiceOption } from '../services/geminiTtsService';
import type { VoiceOption } from '../services/speechService';
import type { VoiceEngine } from '../types/learning';

interface VoiceSettingsBarProps {
  supported: boolean;
  engine: VoiceEngine;
  onChangeEngine: (engine: VoiceEngine) => void;
  voices: VoiceOption[];
  selectedVoiceURI: string | null;
  onSelectVoice: (uri: string) => void;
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

export function VoiceSettingsBar({
  supported,
  engine,
  onChangeEngine,
  voices,
  selectedVoiceURI,
  onSelectVoice,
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
}: VoiceSettingsBarProps) {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [savedNotice, setSavedNotice] = useState(false);

  const frenchLibraryVoices = geminiVoices.filter((v) => v.category === 'french-library');
  const customAccountVoices = geminiVoices.filter((v) => v.category === 'custom');
  const prebuiltVoices = geminiVoices.filter((v) => v.category === 'prebuilt');

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiApiKey(keyInput);
    if (keyInput.trim()) {
      onChangeEngine('gemini');
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  if (!supported) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        O teu navegador não suporta síntese de voz local. Configura abaixo uma chave do Google AI
        Studio para usar o Gemini TTS em francês.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Volume2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Modelo de Voz em Francês (fr-FR)
              </h2>
              <p className="text-sm text-slate-500">
                Escolhe entre as vozes francesas do teu navegador ou o Gemini Neural TTS com
                pronúncia nativa forçada em <code className="font-mono text-xs">fr-FR</code>.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() =>
              onTestVoice(
                'Bonjour ! Bienvenue sur Lexi. Ensemble, nous allons apprendre le français.'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className={`h-4 w-4 ${isSpeaking ? 'animate-pulse' : ''}`} />
            )}
            {isGenerating ? 'A gerar áudio...' : 'Testar Voz'}
          </button>
        </div>

        {/* Seletor de Motor de Voz */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeEngine('browser')}
            className={`rounded-2xl border-2 p-4 text-left transition ${
              engine === 'browser'
                ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-100'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">Vozes do Navegador / Sistema</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                Grátis • Offline
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Usa as vozes francesas (<code className="font-mono">fr-FR</code>) instaladas no teu
              sistema operativo ({voices.length} encontradas).
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeEngine('gemini')}
            className={`rounded-2xl border-2 p-4 text-left transition ${
              engine === 'gemini'
                ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-100'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Gemini Neural TTS (AI Studio)
              </span>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                fr-FR Nativo
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Voz neural <code className="font-mono">gemini-3.8-flash-tts</code> com{' '}
              <code className="font-mono">language: fr-FR</code> e instrução de sotaque parisiense
              autêntico + cache local.
            </p>
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            {errorMessage}
          </div>
        )}

        {/* Configuração do Motor Selecionado */}
        {engine === 'gemini' ? (
          <div className="mt-6 space-y-5 rounded-2xl border border-indigo-100 bg-indigo-50/30 p-5">
            {!isEnvKey ? (
              <form onSubmit={handleSaveKey} className="space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-700 uppercase">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  Chave API do Google AI Studio
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="AIzaSy... (ou define VITE_GEMINI_API_KEY no ficheiro .env)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
                    {savedNotice ? 'Guardada!' : 'Guardar Chave Local'}
                  </button>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Guardada apenas no <code className="font-mono">localStorage</code> deste navegador
                  (ou usa <code className="font-mono">.env</code> com{' '}
                  <code className="font-mono">VITE_GEMINI_API_KEY</code>).
                </p>
              </form>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Chave API do Google AI Studio carregada a partir de{' '}
                <code className="font-mono">.env</code> (<code className="font-mono">VITE_GEMINI_API_KEY</code>).
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Voz Gemini (com sotaque fr-FR forçado)
                  </label>
                  {geminiApiKey && (
                    <button
                      type="button"
                      onClick={onRefreshGeminiVoices}
                      disabled={loadingGeminiVoices}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${loadingGeminiVoices ? 'animate-spin' : ''}`}
                      />
                      Atualizar vozes da conta
                    </button>
                  )}
                </div>

                <select
                  value={selectedGeminiVoice}
                  onChange={(e) => onSelectGeminiVoice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {frenchLibraryVoices.length > 0 && (
                    <optgroup label="Vozes Nativas Francesas (Biblioteca AI Studio)">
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
                  <optgroup label="Vozes Prebuilt Gemini (forçadas para fr-FR)">
                    {prebuiltVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} — {v.description}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Dica: enviamos sempre <code className="font-mono">language: "fr-FR"</code> e
                  instrução de pronúncia francesa nativa para evitar sotaque inglês em palavras
                  isoladas.
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <Gauge className="h-3.5 w-3.5" />
                    Velocidade de Reprodução
                  </label>
                  <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">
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
                  className="w-full accent-indigo-600"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>Mais pausado (0.75x)</span>
                  <span>Normal (0.95x)</span>
                  <span>Rápido (1.2x)</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Voz Francesa do Navegador / Sistema ({voices.length})
              </label>
              {voices.length > 0 ? (
                <select
                  value={selectedVoiceURI ?? ''}
                  onChange={(e) => onSelectVoice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  Nenhuma voz francesa dedicada encontrada no sistema; o navegador usará o motor
                  padrão para <code className="font-mono">fr-FR</code>. Para melhor sotaque, ativa o{' '}
                  <strong>Gemini Neural TTS</strong> acima.
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <Gauge className="h-3.5 w-3.5" />
                  Velocidade Padrão
                </label>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                  {rate.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.2}
                step={0.05}
                value={rate}
                onChange={(e) => onChangeRate(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>Lento (0.6x)</span>
                <span>Normal (0.95x)</span>
                <span>Nativo rápido (1.2x)</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Sparkles className="h-4 w-4 text-blue-600" />
          Laboratório Rápido de Pronúncia (Testa o sotaque francês)
        </div>
        <p className="mb-4 text-xs text-slate-500">
          Clica em qualquer frase abaixo para comparar a pronúncia normal e o modo lento:
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { fr: 'Bonjour, comment allez-vous ?', pt: 'Bom dia, como está?' },
            {
              fr: "Je voudrais un croissant, s'il vous plaît.",
              pt: 'Gostaria de um croissant, por favor.',
            },
            { fr: 'Où est la station de métro ?', pt: 'Onde fica a estação de metro?' },
            {
              fr: "J'aime beaucoup apprendre le français.",
              pt: 'Gosto muito de aprender francês.',
            },
          ].map((item) => (
            <div
              key={item.fr}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.fr}</p>
                <p className="text-xs text-slate-500">{item.pt}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onTestVoice(item.fr)}
                  className="rounded-lg bg-blue-600 p-2 text-white transition hover:bg-blue-700"
                  title="Ouvir normal"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onTestVoice(item.fr, 0.65)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                  title="Ouvir lento (0.65x)"
                >
                  0.65x
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
