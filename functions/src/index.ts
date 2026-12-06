import { GoogleGenAI } from '@google/genai';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const REGION = 'europe-west1';

function getClient(): GoogleGenAI {
  const key = geminiApiKey.value().trim();
  if (!key) {
    throw new HttpsError('failed-precondition', 'GEMINI_API_KEY secret is not configured.');
  }
  return new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: 'v1beta' } });
}

export const geminiTts = onCall(
  { region: REGION, secrets: [geminiApiKey], cors: true },
  async (request) => {
    const { text, voiceId = 'Kore', lang = 'fr-FR', slowMode = false } = (request.data ?? {}) as {
      text?: string;
      voiceId?: string;
      lang?: string;
      slowMode?: boolean;
    };

    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed) {
      throw new HttpsError('invalid-argument', 'Missing text for TTS.');
    }

    const client = getClient();
    const styleInstruction = slowMode
      ? 'Native Parisian French language teacher speaking slowly, clearly, and distinctly in authentic French (fr-FR), with accurate French liaisons and nasal vowels, no English accent'
      : 'Native Parisian French speaker speaking naturally and clearly in authentic French (fr-FR), with accurate French pronunciation, liaisons, and intonation, no English accent';

    const interaction = await client.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: trimmed,
              annotations: [{ type: 'speech_metadata', style: styleInstruction }],
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice: voiceId || 'Kore', language: lang }],
      },
    } as unknown as Parameters<typeof client.interactions.create>[0]);

    const outputAudio = interaction as unknown as {
      output_audio?: { data?: string; mime_type?: string };
      steps?: Array<{
        type?: string;
        content?: Array<{ type?: string; data?: string; mime_type?: string }>;
      }>;
    };

    let audioBase64 = outputAudio.output_audio?.data;
    let mimeType = outputAudio.output_audio?.mime_type || 'audio/wav';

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

    if (!audioBase64) {
      throw new HttpsError('internal', 'No audio returned by Gemini TTS.');
    }

    return { audioBase64, mimeType };
  }
);

export const geminiVoices = onCall(
  { region: REGION, secrets: [geminiApiKey], cors: true },
  async (request) => {
    const { lang = 'fr-FR' } = (request.data ?? {}) as { lang?: string };
    const key = geminiApiKey.value().trim();
    const langCodes = lang === 'fr-FR' ? ['fr-FR', 'fr-CA'] : [lang];
    const params = new URLSearchParams();
    for (const code of langCodes) {
      params.append('language_code', code);
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/voices?${params.toString()}`,
      { headers: { 'x-goog-api-key': key } }
    );

    if (!res.ok) {
      return { voices: [] };
    }
    const data = (await res.json()) as { voices?: unknown[] };
    return { voices: data.voices ?? [] };
  }
);

export const frenchChat = onCall(
  { region: REGION, secrets: [geminiApiKey], cors: true },
  async (request) => {
    const { history = [], userMessage, currentModuleTitle } = (request.data ?? {}) as {
      history?: Array<{ role: 'user' | 'assistant'; frenchText: string }>;
      userMessage?: string;
      currentModuleTitle?: string;
    };

    const trimmed = typeof userMessage === 'string' ? userMessage.trim() : '';
    if (!trimmed) {
      throw new HttpsError('invalid-argument', 'Missing userMessage.');
    }

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value().trim() });
    const systemInstruction = `Tu és o Lexi, um tutor amigável e paciente de Francês para alunos de nível A1/A2 que falam Português.
Regras obrigatórias:
1. Responde SEMPRE em Francês natural, claro e adequado a iniciantes/intermédios (frases curtas a médias, fazendo uma pergunta simples no final para manter a conversa viva).
2. Se o utilizador escrever em Português, responde em Francês simples e encoraja-o gentilmente a tentar a próxima frase em Francês.
3. Se o utilizador cometer erros em Francês, dá uma dica curta e simpática em Português no campo "feedback" (caso contrário, devolve null).
4. Contexto atual do aluno no curso: ${currentModuleTitle ?? 'Primeiros Passos em Francês'}.
5. Devolve APENAS um objeto JSON válido com exatamente estas 3 chaves:
{
  "frenchReply": "resposta em francês",
  "portugueseTranslation": "tradução natural para português da tua resposta em francês",
  "feedback": "correção ou dica curta em português, ou null se não houver erros"
}`;

    const contents = [
      ...history.slice(-10).map((msg) => ({
        role: msg.role === 'user' ? ('user' as const) : ('model' as const),
        parts: [{ text: msg.frenchText }],
      })),
      { role: 'user' as const, parts: [{ text: trimmed }] },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });

    const rawText = response.text?.trim() ?? '';
    try {
      const parsed = JSON.parse(rawText) as {
        frenchReply?: string;
        portugueseTranslation?: string;
        feedback?: string | null;
      };
      return {
        frenchReply: parsed.frenchReply || 'Bonjour ! Comment puis-je vous aider en français ?',
        portugueseTranslation: parsed.portugueseTranslation || '',
        feedback: parsed.feedback ?? null,
      };
    } catch {
      return {
        frenchReply: rawText || 'Très bien ! Continuons en français.',
        portugueseTranslation: '',
        feedback: null,
      };
    }
  }
);

export const evaluatePronunciation = onCall(
  { region: REGION, secrets: [geminiApiKey], cors: true },
  async (request) => {
    const { audioBase64, mimeType = 'audio/webm', targetPhrase } = (request.data ?? {}) as {
      audioBase64?: string;
      mimeType?: string;
      targetPhrase?: string;
    };

    if (!audioBase64 || !targetPhrase) {
      throw new HttpsError('invalid-argument', 'Missing audioBase64 or targetPhrase.');
    }

    const ai = new GoogleGenAI({ apiKey: geminiApiKey.value().trim() });
    const prompt = `És um professor nativo de Francês (fr-FR) especializado em fonética para alunos que falam Português.
O aluno tentou dizer em voz alta esta frase alvo em francês:
"${targetPhrase}"

Ouve atentamente o áudio gravado e avalia a pronúncia do aluno em francês.
Regras:
1. Se o áudio estiver em silêncio, inaudível ou não corresponder de todo à frase, dá score baixo (0-35) e explica gentilmente.
2. Avalia a clareza, vogais nasais (ex: on, an, in), sons típicos franceses (u, ou, r, eu) e ligações (liaisons).
3. Responde em Português claro, encorajador e prático.
4. Devolve APENAS um JSON válido com estas 5 chaves:
{
  "score": número inteiro de 0 a 100,
  "passed": true se score >= 70, caso contrário false,
  "heardText": "transcrição do que o aluno disse em francês",
  "feedback": "avaliação curta e específica em português sobre o que esteve bem e o que melhorar",
  "tip": "uma dica prática curta de pronúncia em português para a próxima tentativa"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const raw = response.text?.trim() ?? '';
    const parsed = JSON.parse(raw) as {
      score?: number;
      passed?: boolean;
      heardText?: string;
      feedback?: string;
      tip?: string;
    };
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? 0))));
    return {
      score,
      passed: parsed.passed ?? score >= 70,
      heardText: parsed.heardText || '—',
      feedback: parsed.feedback || 'Boa tentativa! Ouve novamente o modelo e repete com calma.',
      tip: parsed.tip || 'Presta atenção às vogais nasais e às letras finais mudas em francês.',
    };
  }
);
