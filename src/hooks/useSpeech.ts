import { useCallback, useEffect, useState } from 'react';
import {
  fetchGeminiFrenchVoices,
  getStoredGeminiApiKey,
  hasEnvGeminiApiKey,
  isCloudTtsAvailable,
  PREBUILT_GEMINI_VOICES,
  prefetchGeminiTts,
  saveLocalGeminiApiKey,
  speakWithGeminiTts,
  stopGeminiAudio,
  type GeminiVoiceOption,
} from '../services/geminiTtsService';
import {
  getLanguageVoices,
  isSpeechSupported,
  speakText,
  stopSpeaking,
  type VoiceOption,
} from '../services/speechService';
import type { LanguageCode, VoiceEngine } from '../types/learning';

interface UseSpeechConfig {
  lang?: LanguageCode;
  initialEngine?: VoiceEngine;
  initialBrowserVoiceURI?: string | null;
  initialGeminiVoice?: string;
  initialRate?: number;
}

export function useSpeech({
  lang = 'fr-FR',
  initialEngine = 'gemini',
  initialBrowserVoiceURI = null,
  initialGeminiVoice = 'Kore',
  initialRate = 0.95,
}: UseSpeechConfig = {}) {
  const [engine, setEngine] = useState<VoiceEngine>(initialEngine);
  const [browserVoices, setBrowserVoices] = useState<VoiceOption[]>([]);
  const [selectedBrowserVoiceURI, setSelectedBrowserVoiceURI] = useState<string | null>(
    initialBrowserVoiceURI
  );

  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(() => getStoredGeminiApiKey());
  const [geminiVoices, setGeminiVoices] = useState<GeminiVoiceOption[]>(PREBUILT_GEMINI_VOICES);
  const [selectedGeminiVoice, setSelectedGeminiVoice] = useState<string>(initialGeminiVoice);
  const [loadingGeminiVoices, setLoadingGeminiVoices] = useState(false);

  const [rate, setRate] = useState<number>(initialRate);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const browserSupported = isSpeechSupported();
  const isEnvKey = hasEnvGeminiApiKey();

  const refreshBrowserVoices = useCallback(() => {
    const loaded = getLanguageVoices(lang);
    setBrowserVoices(loaded);
    setSelectedBrowserVoiceURI((current) => {
      if (current && loaded.some((v) => v.voiceURI === current)) {
        return current;
      }
      return loaded[0]?.voiceURI ?? null;
    });
  }, [lang]);

  useEffect(() => {
    if (!browserSupported) return;
    refreshBrowserVoices();
    window.speechSynthesis.addEventListener('voiceschanged', refreshBrowserVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', refreshBrowserVoices);
      stopSpeaking();
      stopGeminiAudio();
    };
  }, [browserSupported, refreshBrowserVoices]);

  const refreshGeminiVoices = useCallback(
    async (keyOverride?: string) => {
      const key = (keyOverride ?? geminiApiKey).trim();
      if (!isCloudTtsAvailable() && !key) {
        setGeminiVoices(PREBUILT_GEMINI_VOICES);
        return;
      }
      setLoadingGeminiVoices(true);
      try {
        const fetched = await fetchGeminiFrenchVoices(key, lang);
        setGeminiVoices(fetched);
        setSelectedGeminiVoice((current) => {
          if (current && fetched.some((v) => v.id === current)) return current;
          const firstFrench = fetched.find((v) => v.category === 'french-library');
          return firstFrench?.id ?? fetched[0]?.id ?? 'Kore';
        });
      } finally {
        setLoadingGeminiVoices(false);
      }
    },
    [geminiApiKey, lang]
  );

  useEffect(() => {
    if (isCloudTtsAvailable() || geminiApiKey) {
      void refreshGeminiVoices(geminiApiKey);
    }
  }, [geminiApiKey, refreshGeminiVoices]);

  const setGeminiApiKey = useCallback((newKey: string) => {
    saveLocalGeminiApiKey(newKey);
    setGeminiApiKeyState(newKey.trim());
    setErrorMessage(null);
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
    stopGeminiAudio();
    setSpeakingText(null);
    setIsGenerating(false);
  }, []);

  const speakBrowser = useCallback(
    (text: string, customRate?: number) => {
      if (!browserSupported) return;
      speakText(text, {
        lang,
        voiceURI: selectedBrowserVoiceURI,
        rate: customRate ?? rate,
        onStart: () => setSpeakingText(text),
        onEnd: () => setSpeakingText(null),
        onError: () => setSpeakingText(null),
      });
    },
    [browserSupported, lang, rate, selectedBrowserVoiceURI]
  );

  const speak = useCallback(
    (text: string, customRate?: number) => {
      setErrorMessage(null);
      stopSpeaking();
      stopGeminiAudio();

      if ((isCloudTtsAvailable() || geminiApiKey.trim()) && (engine === 'gemini' || true)) {
        setIsGenerating(true);
        setSpeakingText(text);
        const slowMode = customRate !== undefined && customRate <= 0.75;

        void speakWithGeminiTts(text, {
          apiKey: geminiApiKey,
          voiceId: selectedGeminiVoice,
          lang,
          rate: customRate ?? rate,
          slowMode,
          onStart: () => {
            setIsGenerating(false);
            setSpeakingText(text);
          },
          onEnd: () => {
            setIsGenerating(false);
            setSpeakingText(null);
          },
          onError: (msg) => {
            setIsGenerating(false);
            setSpeakingText(null);
            setErrorMessage(`Gemini TTS indisponível (${msg}). A usar voz local fr-FR.`);
            speakBrowser(text, customRate);
          },
        });
        return;
      }

      speakBrowser(text, customRate);
    },
    [engine, geminiApiKey, lang, rate, selectedGeminiVoice, speakBrowser]
  );

  const prefetch = useCallback(
    (texts: string[]) => {
      if ((!isCloudTtsAvailable() && !geminiApiKey.trim()) || texts.length === 0) return;
      void prefetchGeminiTts(texts, {
        apiKey: geminiApiKey,
        voiceId: selectedGeminiVoice,
        lang,
      });
    },
    [geminiApiKey, lang, selectedGeminiVoice]
  );

  return {
    supported: browserSupported || isCloudTtsAvailable() || Boolean(geminiApiKey),
    browserSupported,
    engine,
    setEngine,
    voices: browserVoices,
    selectedVoiceURI: selectedBrowserVoiceURI,
    setSelectedVoiceURI: setSelectedBrowserVoiceURI,
    geminiApiKey,
    setGeminiApiKey,
    isEnvKey,
    geminiVoices,
    selectedGeminiVoice,
    setSelectedGeminiVoice,
    loadingGeminiVoices,
    refreshGeminiVoices,
    rate,
    setRate,
    speakingText,
    isSpeaking: speakingText !== null,
    isGenerating,
    errorMessage,
    speak,
    prefetch,
    stop,
  };
}
