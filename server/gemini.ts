/**
 * Server-side Gemini API question generator for Midnight (نص الليل).
 * Uses @google/genai SDK with gemini-4-hydrogen exclusively on the server.
 */
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('مفتاح Gemini API مش متضاف في إعدادات السيرفر (GEMINI_API_KEY).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeQuestionText(q: string): string {
  return q
    .replace(/^["'«»“”*\-\d.)\s]+/, '')
    .replace(/["'«»“”]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateMidnightQuestion(previousQuestions: string[]): Promise<string> {
  const ai = getAiClient();

  const recentList = previousQuestions.slice(-30);
  const avoidBlock =
    recentList.length > 0
      ? `\nالأسئلة اللي اتسألت قبل كده في الجلسة دي (ممنوع تكرارها أو إعادة صياغتها):\n${recentList
          .map((q, idx) => `${idx + 1}. ${q}`)
          .join('\n')}`
      : '';

  const systemInstruction = `أنت معد أسئلة للعبة سهرة شبابية عربية اسمها "نص الليل" بتتلعب بين شلة صحاب.
المطلوب: توليد سؤال واحد بس باللهجة العامية العربية الخفيفة والمفهومة (مصرية/خليجية بيضاء قريبة للكل).
أسلوب السؤال:
- جريء ومحرج شوية بس خفيف ومضحك ويعمل جو ضحك وفضفضة بين الصحاب (زي: موقف محرج، كذبة بيضاء، اعتراف طريف، سر مضحك، تصرف غريب عملته لوحدك، أول انطباع، إلخ).
- قصير وواضح (جملة أو جملتين بحد أقصى، بدون مقدمات ولا شروحات ولا إيموجي).
الضوابط الصارمة:
- ممنوع تماماً أي محتوى جنسي صريح أو إيحاءات خادشة.
- ممنوع الإهانات الشخصية أو التنمر الجارح.
- ممنوع السياسة أو الدين أو الطائفية أو أي مواضيع مؤذية.
اكتب نص السؤال فقط مباشرة.`;

  const normalizedSet = new Set(previousQuestions.map((q) => normalizeQuestionText(q)));

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `اقترح سؤالاً جديداً ومبتكراً ومضحكاً لجلسة نص الليل الآن.${avoidBlock}`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const raw = response.text ?? '';
    const cleaned = normalizeQuestionText(raw);
    if (!cleaned) {
      continue;
    }
    if (!normalizedSet.has(cleaned)) {
      return cleaned;
    }
  }

  throw new Error('تعذر توليد سؤال جديد غير مكرر من Gemini. جرب مرة تانية أو اكتب سؤال يدوي.');
}
