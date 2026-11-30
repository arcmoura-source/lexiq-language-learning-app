import type { LanguageCode } from '../types/learning';

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  voice: SpeechSynthesisVoice;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Devolve vozes filtradas para a língua alvo (ex: fr-FR, fr-CA, fr-*),
 * ordenadas dando prioridade a vozes naturais / fr-FR.
 */
export function getLanguageVoices(targetLang: LanguageCode = 'fr-FR'): VoiceOption[] {
  if (!isSpeechSupported()) return [];

  const langPrefix = targetLang.split('-')[0].toLowerCase();
  const allVoices = window.speechSynthesis.getVoices();

  const matching = allVoices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix)
  );

  const scored = matching
    .map((voice) => {
      let score = 0;
      const lowerName = voice.name.toLowerCase();
      const lowerLang = voice.lang.toLowerCase();

      if (lowerLang === targetLang.toLowerCase()) score += 20;
      if (lowerName.includes('natural') || lowerName.includes('neural')) score += 15;
      if (lowerName.includes('google') || lowerName.includes('online')) score += 10;
      if (lowerName.includes('denise') || lowerName.includes('henri') || lowerName.includes('thomas') || lowerName.includes('amélie')) {
        score += 8;
      }

      return { voice, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.map(({ voice }) => ({
    voiceURI: voice.voiceURI,
    name: voice.name,
    lang: voice.lang,
    localService: voice.localService,
    voice,
  }));
}

export interface SpeakOptions {
  lang?: LanguageCode;
  voiceURI?: string | null;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function speakText(text: string, options: SpeakOptions = {}): void {
  if (!isSpeechSupported() || !text.trim()) {
    options.onError?.();
    return;
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  const lang = options.lang ?? 'fr-FR';
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = options.rate ?? 0.95;
  utterance.pitch = options.pitch ?? 1.0;

  const voices = getLanguageVoices(lang);
  if (options.voiceURI) {
    const selected = voices.find((v) => v.voiceURI === options.voiceURI);
    if (selected) {
      utterance.voice = selected.voice;
      utterance.lang = selected.lang;
    }
  } else if (voices.length > 0) {
    utterance.voice = voices[0].voice;
    utterance.lang = voices[0].lang;
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.();

  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}
