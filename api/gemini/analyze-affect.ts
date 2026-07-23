import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY Vercel environment variable olarak tanimlanmadi.',
    });
  }

  try {
    const { emotions, behaviorStats, landmarksSummary, headPose, imageBase64 } = req.body ?? {};
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `Sen kidemli bir Affective Computing, Computer Vision ve yuz ifadesi sinyal analizi uzmanisin.
Yaniti Turkce yaz. Kesin psikolojik tani verme; skorlarin yuz ifadesi ve davranissal sinyal oldugunu acikca belirt.`;

    const promptText = `
Anlik Duygu Dagilimi:
${JSON.stringify(emotions, null, 2)}

Son 10 Saniyelik Davranis Metrikleri:
- Davranis Durumu: ${behaviorStats?.behaviorState || 'N/A'}
- Ortalama Stres Skoru: %${behaviorStats?.stressScore || 0}
- Ortalama Kaygi Skoru: %${behaviorStats?.anxietyScore || 0}
- Goz Temasi Orani: %${behaviorStats?.eyeContactRatio || 0}
- Dakikadaki Goz Kirpma Orani: ${behaviorStats?.blinkRate || 0}
- Mikro-Mimik Tetiklenme Sayisi: ${behaviorStats?.microExpressionCount || 0}

Yuz Geometrisi Metrikleri:
- Yuz Kas Asimetri Orani: %${landmarksSummary?.asymmetryRatio || 0}
- Dudak Siklik: %${landmarksSummary?.lipTightness || 0}
- Kas Gerginligi: %${landmarksSummary?.eyebrowTension || 0}
- Gulumseme Derecesi: %${landmarksSummary?.smileDegree || 0}
- Dis Gorunme Durumu: ${landmarksSummary?.teethVisible ? 'Evet' : 'Hayir'}
- Bas Acilari: Pitch=${headPose?.pitch || 0}, Yaw=${headPose?.yaw || 0}, Roll=${headPose?.roll || 0}

Bu verileri sentezleyerek profesyonel ama sinirlarini belirten bir yuz ifadesi sinyali ve bilissel yuk raporu olustur.`;

    const contentsParts: any[] = [{ text: promptText }];

    if (typeof imageBase64 === 'string' && imageBase64.includes('base64,')) {
      contentsParts.unshift({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imageBase64.split('base64,')[1],
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: contentsParts },
      config: {
        systemInstruction,
        temperature: 0.6,
      },
    });

    return res.status(200).json({ report: response.text });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Duygu analizi raporu olusturulamadi.' });
  }
}
