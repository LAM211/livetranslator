export async function transcribeAudioBlob(audioBlob, groqApiKey) {
  if (!groqApiKey) {
    throw new Error("Groq API key is missing.");
  }

  const formData = new FormData();
  const ext = audioBlob.type.includes("webm")
    ? "webm"
    : audioBlob.type.includes("mp4")
    ? "mp4"
    : "wav";

  formData.append("file", audioBlob, `audio.${ext}`);
  formData.append("model", "whisper-large-v3-turbo");
  formData.append("response_format", "verbose_json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq STT failed (${res.status}): ${errText}`);
  }

  const data = await res.json();

  if (Array.isArray(data.segments) && data.segments.length > 0) {
    return data.segments.map((seg, idx) => ({
      id: idx,
      start: Number(seg.start ?? 0),
      end: Number(seg.end ?? 0),
      sourceText: (seg.text || "").trim(),
      text: (seg.text || "").trim(),
    }));
  }

  return [
    {
      id: 0,
      start: 0,
      end: Number(data.duration ?? 10),
      sourceText: (data.text || "").trim(),
      text: (data.text || "").trim(),
    },
  ];
}
