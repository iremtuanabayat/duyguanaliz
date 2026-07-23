import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const serverDir = join(process.cwd(), 'dist', 'server');
mkdirSync(serverDir, { recursive: true });

writeFileSync(
  join(serverDir, 'index.js'),
  `const json = (data, init = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...(init.headers ?? {}),
    },
  });

async function handleGeminiAffectReport(request, env) {
  if (!env.GEMINI_API_KEY) {
    return json({ error: "GEMINI_API_KEY hosted environment variable is not configured." }, { status: 400 });
  }

  const payload = await request.json();
  const promptText = \`
Anlik Duygu Dagilimi:
\${JSON.stringify(payload.emotions, null, 2)}

Son 10 Saniyelik Davranis Metrikleri:
- Davranis Durumu: \${payload.behaviorStats?.behaviorState || "N/A"}
- Ortalama Stres Skoru: %\${payload.behaviorStats?.stressScore || 0}
- Ortalama Kaygi Skoru: %\${payload.behaviorStats?.anxietyScore || 0}
- Goz Temasi Orani: %\${payload.behaviorStats?.eyeContactRatio || 0}
- Dakikadaki Goz Kirpma Orani: \${payload.behaviorStats?.blinkRate || 0}

Yuz Geometrisi Metrikleri:
- Yuz Kas Asimetri Orani: %\${payload.landmarksSummary?.asymmetryRatio || 0}
- Dudak Siklik: %\${payload.landmarksSummary?.lipTightness || 0}
- Kas Gerginligi: %\${payload.landmarksSummary?.eyebrowTension || 0}
- Gulumseme Derecesi: %\${payload.landmarksSummary?.smileDegree || 0}
- Bas Acilari: Pitch=\${payload.headPose?.pitch || 0}, Yaw=\${payload.headPose?.yaw || 0}, Roll=\${payload.headPose?.roll || 0}

Bu verileri kesin tani gibi sunmadan, Turkce ve profesyonel bir yuz ifadesi sinyali raporu olarak yorumla.\`;

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + env.GEMINI_API_KEY,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        systemInstruction: {
          parts: [{ text: "Sen affective computing ve computer vision alaninda dikkatli, sinirlarini belirten Turkce raporlar yazan bir uzmansin." }],
        },
      }),
    }
  );

  if (!response.ok) {
    return json({ error: "Gemini raporu olusturulamadi." }, { status: response.status });
  }

  const data = await response.json();
  const report = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\\n") || "";
  return json({ report });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({ status: "ok", timestamp: new Date().toISOString() });
    }

    if (url.pathname === "/api/gemini/analyze-affect" && request.method === "POST") {
      return handleGeminiAffectReport(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
`
);
