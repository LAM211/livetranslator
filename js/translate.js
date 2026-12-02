export async function translateSegments(segments, targetLanguage, geminiApiKey) {
  if (!geminiApiKey) {
    throw new Error("Gemini API key is missing.");
  }
  if (!Array.isArray(segments) || segments.length === 0) {
    return [];
  }

  const payloadLines = segments.map((s) => ({
    id: s.id,
    text: s.sourceText || s.text,
  }));

  const prompt = [
    `Translate each item's "text" into ${targetLanguage}.`,
    `Keep tone natural for social media video subtitles.`,
    `Return ONLY valid JSON array with objects containing "id" and "translatedText".`,
    JSON.stringify(payloadLines),
  ].join("\n");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      geminiApiKey
    )}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini Translation failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "[]";

  let parsed = [];
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const cleaned = rawText.replace(/```json|```/gi, "").trim();
    parsed = JSON.parse(cleaned);
  }

  const mapById = new Map();
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      mapById.set(item.id, item.translatedText);
    }
  }

  return segments.map((seg) => ({
    ...seg,
    text: mapById.get(seg.id) || seg.sourceText || seg.text,
  }));
}
