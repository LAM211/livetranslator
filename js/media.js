const EXTRACTOR_WORKER_URL =
  "https://akariz-extractor.laminn238265.workers.dev";

let activeObjectUrl = "";

function setObjectUrl(blob) {
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // Ignore revoke errors
    }
  }
  activeObjectUrl = URL.createObjectURL(blob);
  return activeObjectUrl;
}

function isDirectMediaUrl(url) {
  return /\.(mp4|webm|ogg|mp3|m4a|wav)(\?|#|$)/i.test(url);
}

function isSocialLink(url) {
  return /(facebook\.com|fb\.watch|m\.facebook\.com|tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com)/i.test(
    url
  );
}

async function fetchValidMediaBlob(url, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      let detail = "";
      try {
        const errJson = await res.json();
        detail = errJson?.error ? `: ${errJson.error}` : "";
      } catch {
        // Ignore non-JSON error body
      }
      throw new Error(`Media download failed (${res.status})${detail}`);
    }

    const contentType = (res.headers.get("Content-Type") || "").toLowerCase();
    if (
      contentType.includes("text/html") ||
      contentType.includes("application/json")
    ) {
      throw new Error("Received non-media response instead of video/audio");
    }

    const blob = await res.blob();
    if (!blob || blob.size < 1024) {
      throw new Error("Downloaded media is empty or too small");
    }

    return blob;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveMediaSource({ linkUrl = "", localFile = null }) {
  // 1. Local file selected
  if (localFile) {
    const playableUrl = setObjectUrl(localFile);
    return {
      isDirectMedia: true,
      playableUrl,
      mediaBlob: localFile,
      sourceType: "local-file",
    };
  }

  const trimmedUrl = (linkUrl || "").trim();
  if (!trimmedUrl) {
    throw new Error("Please paste a video link or choose a local media file.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    throw new Error("Please enter a valid URL starting with http:// or https://");
  }

  const normalizedUrl = parsedUrl.toString();

  // 2. Direct media URL
  if (isDirectMediaUrl(normalizedUrl)) {
    const mediaBlob = await fetchValidMediaBlob(normalizedUrl);
    const playableUrl = setObjectUrl(mediaBlob);
    return {
      isDirectMedia: true,
      playableUrl,
      mediaBlob,
      sourceType: "direct-url",
    };
  }

  // 3. Social link (Facebook / TikTok) via Cloudflare Worker
  if (isSocialLink(normalizedUrl)) {
    if (!EXTRACTOR_WORKER_URL) {
      return {
        isDirectMedia: false,
        playableUrl: "",
        mediaBlob: null,
        sourceType: "social-link",
      };
    }

    const extractController = new AbortController();
    const extractTimer = setTimeout(() => extractController.abort(), 25000);

    let data;
    try {
      const extractRes = await fetch(EXTRACTOR_WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
        signal: extractController.signal,
      });

      data = await extractRes.json().catch(() => ({}));
      if (!extractRes.ok || (!data.proxyUrl && !data.mediaUrl)) {
        throw new Error(
          data.error || "Unable to extract video from this social link."
        );
      }
    } finally {
      clearTimeout(extractTimer);
    }

    let mediaBlob = null;
    const sourcesToTry = [data.proxyUrl, data.mediaUrl].filter(Boolean);
    let lastError = null;

    for (const candidateUrl of sourcesToTry) {
      try {
        mediaBlob = await fetchValidMediaBlob(candidateUrl);
        if (mediaBlob) break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!mediaBlob) {
      throw new Error(
        lastError?.message || "Could not download extracted video stream."
      );
    }

    const playableUrl = setObjectUrl(mediaBlob);
    return {
      isDirectMedia: true,
      playableUrl,
      mediaBlob,
      sourceType: "extractor-worker",
    };
  }

  // 4. Other non-direct URLs
  return {
    isDirectMedia: false,
    playableUrl: "",
    mediaBlob: null,
    sourceType: "unknown-url",
  };
}
