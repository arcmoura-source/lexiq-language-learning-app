import { GoogleGenAI } from '@google/genai';
import {
  getStoredGeminiApiKey,
  isCloudTtsAvailable,
  LEXI_API_BASE_URL,
} from './geminiTtsService';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  frenchText: string;
  portugueseTranslation?: string;
  feedback?: string | null;
  createdAt: number;
}

export interface ChatReply {
  frenchReply: string;
  portugueseTranslation: string;
  feedback: string | null;
}

const CHAT_MODEL = 'gemini-3.5-flash-lite';

export async function sendFrenchChatMessage(
  history: ChatMessage[],
  userMessage: string,
  currentModuleTitle?: string
): Promise<ChatReply> {
  if (isCloudTtsAvailable()) {
    const res = await fetch(`${LEXI_API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        history: history.slice(-10).map((m) => ({
          role: m.role,
          frenchText: m.frenchText,
        })),
        userMessage,
        currentModuleTitle,
      }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Erro no Chat (${res.status})`);
    }
    return (await res.json()) as ChatReply;
  }

  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'API key do Google AI Studio não encontrada neste navegador. Verifica a tua configuração.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });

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
    {
      role: 'user' as const,
      parts: [{ text: userMessage }],
    },
  ];

  const response = await ai.models.generateContent({
    model: CHAT_MODEL,
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      temperature: 0.7,
    },
  });

  const rawText = response.text?.trim() ?? '';
  try {
    const parsed = JSON.parse(rawText) as Partial<ChatReply>;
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
