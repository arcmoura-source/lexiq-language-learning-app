import { GoogleGenAI } from '@google/genai';
import {
  getStoredGeminiApiKey,
  isCloudTtsAvailable,
  LEXI_API_BASE_URL,
} from './geminiTtsService';

export interface PronunciationEvaluation {
  score: number;
  passed: boolean;
  heardText: string;
  feedback: string;
  tip: string;
}

const EVAL_MODEL = 'gemini-3.5-flash-lite';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Falha ao ler o áudio gravado.'));
    reader.readAsDataURL(blob);
  });
}

export async function evaluateFrenchPronunciation(
  audioBlob: Blob,
  targetPhrase: string
): Promise<PronunciationEvaluation> {
  const base64Audio = await blobToBase64(audioBlob);
  const mimeType = (audioBlob.type || 'audio/webm').split(';')[0];

  if (isCloudTtsAvailable()) {
    const res = await fetch(`${LEXI_API_BASE_URL}/api/pronunciation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: base64Audio, mimeType, targetPhrase }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Erro na avaliação (${res.status})`);
    }
    return (await res.json()) as PronunciationEvaluation;
  }

  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'API key do Google AI Studio não encontrada para avaliar a pronúncia.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });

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
    model: EVAL_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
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
  try {
    const parsed = JSON.parse(raw) as Partial<PronunciationEvaluation>;
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? 0))));
    return {
      score,
      passed: parsed.passed ?? score >= 70,
      heardText: parsed.heardText || '—',
      feedback: parsed.feedback || 'Boa tentativa! Ouve novamente o modelo e repete com calma.',
      tip: parsed.tip || 'Presta atenção às vogais nasais e às letras finais mudas em francês.',
    };
  } catch {
    throw new Error('Não foi possível interpretar a avaliação da pronúncia.');
  }
}
