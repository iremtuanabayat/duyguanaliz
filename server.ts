import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Server-side Gemini AI setup
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Deep Gemini Micro-Expression & Affect Psychology Report API
app.post("/api/gemini/analyze-affect", async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(400).json({
        error: "GEMINI_API_KEY bulunamadı. Lütfen Secrets panelinden API anahtarını tanımlayın.",
      });
    }

    const { emotions, behaviorStats, landmarksSummary, headPose, imageBase64 } = req.body;

    const systemInstruction = `Sen kıdemli bir Affective Computing, Nöropsikoloji ve Computer Vision uzmanısın.
Görevin, kamera görüntüsünden ve MediaPipe Face Mesh yüz landmarks metriklerinden elde edilen verileri derinlemesine analiz edip Türkçe profesyonel psikolojik/davranışsal duygu raporu sunmaktır.
Yanıtını Markdown formatında; 
1. 🧠 Genel Psikolojik Durum Özeti,
2. 👁️ Bakış, Mikro-Mimik ve Yüz Asimetrisi Yorumu,
3. 📊 Stres & Kaygı Düzeyi Değerlendirmesi,
4. 💡 Öneriler ve Bilişsel Yük Notları
başlıkları altında net, profesyonel ve analitik şekilde yaz.`;

    const promptText = `
Anlık Duygu Dağılımı:
${JSON.stringify(emotions, null, 2)}

Son 10 Saniyelik Davranış Metrikleri:
- Davranış Durumu: ${behaviorStats?.behaviorState || "N/A"}
- Ortalama Stres Skoru: %${behaviorStats?.stressScore || 0}
- Ortalama Kaygı Skoru: %${behaviorStats?.anxietyScore || 0}
- Göz Teması Oranı: %${behaviorStats?.eyeContactRatio || 0}
- Dakikadaki Göz Kırpma Oranı (BPM): ${behaviorStats?.blinkRate || 0}
- Mikro-Mimik Tetiklenme Sayısı: ${behaviorStats?.microExpressionCount || 0}

Yüz Geometrisi Metrikleri:
- Yüz Kas Asimetri Oranı: %${landmarksSummary?.asymmetryRatio || 0}
- Dudak Sıkılığı: %${landmarksSummary?.lipTightness || 0}
- Kaş Çatma / Gerginlik: %${landmarksSummary?.eyebrowTension || 0}
- Gülümseme Derecesi: %${landmarksSummary?.smileDegree || 0}
- Diş Görünme Durumu: ${landmarksSummary?.teethVisible ? "Evet" : "Hayır"}
- Baş Açıları: Pitch=${headPose?.pitch || 0}°, Yaw=${headPose?.yaw || 0}°, Roll=${headPose?.roll || 0}°

Lütfen bu verileri sentezleyerek detaylı, uzman seviyesinde bir duygu ve bilişsel yük raporu oluştur.`;

    const contentsParts: any[] = [{ text: promptText }];

    if (imageBase64 && imageBase64.includes("base64,")) {
      const base64Data = imageBase64.split("base64,")[1];
      contentsParts.unshift({
        inlineData: {
          mimeType: "image/jpeg",
          data: base64Data,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: { parts: contentsParts },
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ report: response.text });
  } catch (err: any) {
    console.error("Gemini affect analysis error:", err);
    res.status(500).json({ error: err.message || "Duygu analizi raporu oluşturulamadı." });
  }
});

// Vite Middleware for Dev and Static file serving for Prod
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[AffectVision System] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
