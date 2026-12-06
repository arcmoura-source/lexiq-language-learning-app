import { GoogleGenAI } from '@google/genai';
import type { LanguageCode } from '../types/learning';

export const LEXI_API_BASE_URL =
  (import.meta.env.VITE_LEXI_API_URL as string | undefined)?.trim() ||
  'https://lexi-api-sable.vercel.app';

export function isCloudTtsAvailable(): boolean {
  return Boolean(LEXI_API_BASE_URL);
}

export interface GeminiVoiceOption {
  id: string;
  name: string;
  category: 'french-library' | 'custom' | 'prebuilt';
  lang?: string;
  description?: string;
}

const GEMINI_KEY_STORAGE = 'linguaflow_gemini_api_key_v1';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';

export const PREBUILT_GEMINI_VOICES: GeminiVoiceOption[] = [
  { id: 'Kore', name: 'Kore', category: 'prebuilt', description: 'Clara e equilibrada (feminina)' },
  { id: 'Aoede', name: 'Aoede', category: 'prebuilt', description: 'Expressiva e calorosa (feminina)' },
  { id: 'Leda', name: 'Leda', category: 'prebuilt', description: 'Suave e pedagógica (feminina)' },
  { id: 'Zephyr', name: 'Zephyr', category: 'prebuilt', description: 'Brilhante e natural (feminina)' },
  { id: 'Charon', name: 'Charon', category: 'prebuilt', description: 'Calma e articulada (masculina)' },
  { id: 'Fenrir', name: 'Fenrir', category: 'prebuilt', description: 'Firme e expressiva (masculina)' },
  { id: 'Puck', name: 'Puck', category: 'prebuilt', description: 'Dinâmica e jovem (masculina)' },
];

// Cache em memória de Blob URLs + deduplicação de pedidos em curso
const audioCache = new Map<string, string>();
const pendingRequests = new Map<string, Promise<string>>();
let activeAudioElement: HTMLAudioElement | null = null;

const IDB_NAME = 'lexi_audio_cache_v1';
const IDB_STORE = 'clips';

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedBlob(cacheKey: string): Promise<Blob | null> {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(cacheKey);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCachedBlob(cacheKey: string, blob: Blob): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, cacheKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function getStoredGeminiApiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function hasEnvGeminiApiKey(): boolean {
  return Boolean((import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim());
}

export function saveLocalGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (!trimmed) {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    }
  } catch {
    // Ignorar erros de storage
  }
}

function createClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta' },
  });
}

/**
 * Carrega as vozes disponíveis na conta do utilizador (biblioteca francesa fr-FR/fr-CA
 * e vozes personalizadas/prompted/replicated) usando a Voices API do Gemini.
 */
export async function fetchGeminiFrenchVoices(
  apiKey: string,
  targetLang: LanguageCode = 'fr-FR'
): Promise<GeminiVoiceOption[]> {
  const useCloud = isCloudTtsAvailable();
  if (!useCloud && !apiKey.trim()) {
    return PREBUILT_GEMINI_VOICES;
  }

  const results: GeminiVoiceOption[] = [];
  const seenIds = new Set<string>();

  try {
    let rawVoices: Array<{
      id?: string;
      name?: string;
      display_name?: string;
      type?: string;
      language_codes?: string[];
      language_code?: string;
      description?: string;
    }> = [];

    if (useCloud) {
      const res = await fetch(
        `${LEXI_API_BASE_URL}/api/voices?lang=${encodeURIComponent(targetLang)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { voices?: typeof rawVoices };
        rawVoices = data.voices ?? [];
      }
    } else {
      const langCodes = targetLang === 'fr-FR' ? ['fr-FR', 'fr-CA'] : [targetLang];
      const params = new URLSearchParams();
      for (const code of langCodes) {
        params.append('language_code', code);
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/voices?${params.toString()}`,
        {
          headers: {
            'x-goog-api-key': apiKey.trim(),
          },
        }
      );

      if (res.ok) {
        const data = (await res.json()) as { voices?: typeof rawVoices };
        rawVoices = data.voices ?? [];
      }
    }

    for (const v of rawVoices) {
      const id = v.id || v.name;
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);

      const isCustom = v.type === 'prompted' || v.type === 'replicated';
      results.push({
        id,
        name: v.display_name || v.name || id,
        category: isCustom ? 'custom' : 'french-library',
        lang: v.language_code || v.language_codes?.[0] || targetLang,
        description:
          v.description || (isCustom ? 'Voz da tua conta AI Studio' : 'Voz nativa francesa'),
      });
    }
  } catch {
    // Se a listagem da Voices API não estiver disponível, mantemos as vozes prebuilt
  }

  for (const prebuilt of PREBUILT_GEMINI_VOICES) {
    if (!seenIds.has(prebuilt.id)) {
      seenIds.add(prebuilt.id);
      results.push(prebuilt);
    }
  }

  return results;
}

function base64ToBlob(base64: string, mimeType = 'audio/wav'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function stopGeminiAudio(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
}

export interface GeminiSpeakOptions {
  apiKey: string;
  voiceId: string;
  lang?: LanguageCode;
  rate?: number;
  slowMode?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

async function getOrCreateAudioUrl(
  trimmed: string,
  apiKey: string,
  voiceId: string,
  lang: LanguageCode,
  slowMode: boolean
): Promise<string> {
  const cacheKey = `${lang}::${voiceId}::${slowMode ? 'slow' : 'normal'}::${trimmed}`;

  const memHit = audioCache.get(cacheKey);
  if (memHit) return memHit;

  const inflight = pendingRequests.get(cacheKey);
  if (inflight) return inflight;

  const task = (async () => {
    const idbBlob = await getCachedBlob(cacheKey);
    if (idbBlob) {
      const url = URL.createObjectURL(idbBlob);
      audioCache.set(cacheKey, url);
      return url;
    }

    let audioBase64: string | undefined;
    let mimeType = 'audio/wav';

    if (isCloudTtsAvailable()) {
      const res = await fetch(`${LEXI_API_BASE_URL}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          voiceId: voiceId || 'Kore',
          lang,
          slowMode,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Erro TTS (${res.status})`);
      }
      const data = (await res.json()) as { audioBase64: string; mimeType?: string };
      audioBase64 = data.audioBase64;
      mimeType = data.mimeType || mimeType;
    } else {
      const client = createClient(apiKey.trim());
      const styleInstruction = slowMode
        ? 'Native Parisian French language teacher speaking slowly, clearly, and distinctly in authentic French (fr-FR), with accurate French liaisons and nasal vowels, no English accent'
        : 'Native Parisian French speaker speaking naturally and clearly in authentic French (fr-FR), with accurate French pronunciation, liaisons, and intonation, no English accent';

      const interaction = await client.interactions.create({
        model: GEMINI_TTS_MODEL,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text: trimmed,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: styleInstruction,
                  },
                ],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              voice: voiceId || 'Kore',
              language: lang,
            },
          ],
        },
      } as Parameters<typeof client.interactions.create>[0]);

      const outputAudio = interaction as unknown as {
        output_audio?: { data?: string; mime_type?: string };
        steps?: Array<{
          type?: string;
          content?: Array<{ type?: string; data?: string; mime_type?: string }>;
        }>;
      };

      audioBase64 = outputAudio.output_audio?.data;
      mimeType = outputAudio.output_audio?.mime_type || mimeType;

      if (!audioBase64 && Array.isArray(outputAudio.steps)) {
        for (const step of outputAudio.steps) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            for (const part of step.content) {
              if (part.type === 'audio' && part.data) {
                audioBase64 = part.data;
                mimeType = part.mime_type || mimeType;
              }
            }
          }
        }
      }
    }

    if (!audioBase64) {
      throw new Error('O modelo Gemini TTS não devolveu dados de áudio.');
    }

    const blob = base64ToBlob(audioBase64, mimeType);
    const blobUrl = URL.createObjectURL(blob);
    audioCache.set(cacheKey, blobUrl);
    void saveCachedBlob(cacheKey, blob);
    return blobUrl;
  })();

  pendingRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

/**
 * Pré-carrega em segundo plano uma lista de palavras/frases para reprodução instantânea.
 */
export async function prefetchGeminiTts(
  texts: string[],
  options: { apiKey: string; voiceId: string; lang?: LanguageCode }
): Promise<void> {
  const apiKey = options.apiKey.trim();
  if (!isCloudTtsAvailable() && !apiKey) return;

  const lang = options.lang ?? 'fr-FR';
  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean)));
  const concurrency = 2;
  let index = 0;

  async function worker() {
    while (index < unique.length) {
      const current = unique[index++];
      try {
        await getOrCreateAudioUrl(current, apiKey, options.voiceId, lang, false);
      } catch {
        // Ignorar erros silenciosamente no pré-carregamento
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker));
}

/**
 * Gera e reproduz áudio em francês nativo autêntico via Gemini TTS (`gemini-3.8-flash-tts`),
 * forçando `language: 'fr-FR'` no `speech_config` e estilo explícito de pronúncia francesa nativa.
 */
export async function speakWithGeminiTts(
  text: string,
  options: GeminiSpeakOptions
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  stopGeminiAudio();

  const lang = options.lang ?? 'fr-FR';
  const slowMode = options.slowMode ?? (options.rate !== undefined && options.rate <= 0.75);

  try {
    const blobUrl = await getOrCreateAudioUrl(
      trimmed,
      options.apiKey,
      options.voiceId,
      lang,
      slowMode
    );

    const audio = new Audio(blobUrl);
    if (options.rate && !slowMode) {
      audio.playbackRate = Math.min(1.3, Math.max(0.75, options.rate));
    }

    activeAudioElement = audio;
    audio.onplay = () => options.onStart?.();
    audio.onended = () => {
      if (activeAudioElement === audio) activeAudioElement = null;
      options.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudioElement === audio) activeAudioElement = null;
      options.onError?.('Erro ao reproduzir o áudio gerado pelo Gemini.');
    };

    await audio.play();
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Erro ao gerar voz com o Gemini TTS.';
    options.onError?.(message);
  }
}
