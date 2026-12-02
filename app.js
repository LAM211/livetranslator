import { resolveMediaSource } from "./js/media.js";
import { transcribeAudioBlob } from "./js/transcribe.js";
import { translateSegments } from "./js/translate.js";
import { SubtitleSyncController } from "./js/subtitle-sync.js";

const STORAGE_KEYS = {
  GROQ: "akariz_groq_api_key",
  GEMINI: "akariz_gemini_api_key",
};

// Elements
const tabButtons = document.querySelectorAll(".tab-btn");
const panels = document.querySelectorAll(".panel");

const groqInput = document.getElementById("groq-key");
const geminiInput = document.getElementById("gemini-key");
const groqStatus = document.getElementById("groq-status");
const geminiStatus = document.getElementById("gemini-status");
const miniGroqStatus = document.getElementById("mini-groq-status");
const miniGeminiStatus = document.getElementById("mini-gemini-status");

const testGroqBtn = document.getElementById("test-groq-btn");
const testGeminiBtn = document.getElementById("test-gemini-btn");
const saveKeysBtn = document.getElementById("save-keys-btn");
const clearKeysBtn = document.getElementById("clear-keys-btn");

const videoInput = document.getElementById("video-link-input");
const localFileInput = document.getElementById("local-media-file");
const targetLangSelect = document.getElementById("target-lang");
const translateBtn = document.getElementById("translate-btn");
const processStatus = document.getElementById("process-status");
const playerWrapper = document.getElementById("player-wrapper");
const videoPlayer = document.getElementById("video-player");
const subtitleOverlay = document.getElementById("subtitle-overlay");
const rotateBtn = document.getElementById("rotate-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");

// Subtitle Controls
const subSizeInput = document.getElementById("sub-size");
const subSizeVal = document.getElementById("sub-size-val");
const subBgOpacityInput = document.getElementById("sub-bg-opacity");
const subBgOpacityVal = document.getElementById("sub-bg-opacity-val");
const subBgColorInput = document.getElementById("sub-bg-color");
const subTextColorInput = document.getElementById("sub-text-color");
const subDelayInput = document.getElementById("sub-delay");
const subDelayVal = document.getElementById("sub-delay-val");

const syncController = new SubtitleSyncController(videoPlayer, subtitleOverlay);
let isRotatedLandscape = false;

// Fullscreen & Screen Rotate with Subtitles
function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement || document.webkitFullscreenElement
  );
}

function applyLandscapeState(enable) {
  isRotatedLandscape = enable;
  if (enable) {
    if (isFullscreenActive()) {
      playerWrapper.classList.remove("forced-landscape");
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("landscape").catch(() => {
          playerWrapper.classList.add("forced-landscape");
        });
      } else {
        playerWrapper.classList.add("forced-landscape");
      }
    } else {
      playerWrapper.classList.add("forced-landscape");
    }
    rotateBtn.textContent = "Portrait";
  } else {
    playerWrapper.classList.remove("forced-landscape");
    if (screen.orientation && screen.orientation.unlock) {
      try {
        screen.orientation.unlock();
      } catch {
        // Ignore unlock errors on unsupported browsers
      }
    }
    rotateBtn.textContent = "Rotate";
  }
}

async function toggleRotate() {
  applyLandscapeState(!isRotatedLandscape);
}

async function toggleWrapperFullscreen() {
  try {
    if (!isFullscreenActive()) {
      if (playerWrapper.requestFullscreen) {
        await playerWrapper.requestFullscreen();
      } else if (playerWrapper.webkitRequestFullscreen) {
        playerWrapper.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  } catch (err) {
    processStatus.textContent = `Fullscreen error: ${err.message}`;
  }
}

function handleFullscreenChange() {
  const active = isFullscreenActive();
  fullscreenBtn.textContent = active ? "Exit Fullscreen" : "Fullscreen";
  if (!active && isRotatedLandscape) {
    applyLandscapeState(false);
  } else if (active && isRotatedLandscape) {
    applyLandscapeState(true);
  }
}

rotateBtn.addEventListener("click", toggleRotate);
fullscreenBtn.addEventListener("click", toggleWrapperFullscreen);
document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

// Tab Switching
function switchTab(targetId) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.target === targetId);
  });
  panels.forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== targetId);
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.target));
});

// Status Helper
function setPill(el, miniEl, text, type) {
  el.textContent = text;
  el.className = "status-pill";
  if (type === "ok") el.classList.add("status-ok");
  else if (type === "err") el.classList.add("status-err");
  else el.classList.add("status-idle");

  if (miniEl) miniEl.textContent = text;
}

// Test Groq API Key
async function testGroqKey(key) {
  if (!key) {
    setPill(groqStatus, miniGroqStatus, "Missing Key", "err");
    return false;
  }
  setPill(groqStatus, miniGroqStatus, "Testing...", "idle");
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
    });
    if (res.ok) {
      setPill(groqStatus, miniGroqStatus, "Connected", "ok");
      return true;
    }
    setPill(groqStatus, miniGroqStatus, `Invalid (${res.status})`, "err");
    return false;
  } catch {
    setPill(groqStatus, miniGroqStatus, "Network Error", "err");
    return false;
  }
}

// Test Gemini API Key
async function testGeminiKey(key) {
  if (!key) {
    setPill(geminiStatus, miniGeminiStatus, "Missing Key", "err");
    return false;
  }
  setPill(geminiStatus, miniGeminiStatus, "Testing...", "idle");
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        key
      )}`
    );
    if (res.ok) {
      setPill(geminiStatus, miniGeminiStatus, "Connected", "ok");
      return true;
    }
    setPill(geminiStatus, miniGeminiStatus, `Invalid (${res.status})`, "err");
    return false;
  } catch {
    setPill(geminiStatus, miniGeminiStatus, "Network Error", "err");
    return false;
  }
}

testGroqBtn.addEventListener("click", () => testGroqKey(groqInput.value.trim()));
testGeminiBtn.addEventListener("click", () =>
  testGeminiKey(geminiInput.value.trim())
);

saveKeysBtn.addEventListener("click", async () => {
  const groqKey = groqInput.value.trim();
  const geminiKey = geminiInput.value.trim();

  if (groqKey) localStorage.setItem(STORAGE_KEYS.GROQ, groqKey);
  if (geminiKey) localStorage.setItem(STORAGE_KEYS.GEMINI, geminiKey);

  await Promise.all([testGroqKey(groqKey), testGeminiKey(geminiKey)]);
  switchTab("player-view");
});

clearKeysBtn.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEYS.GROQ);
  localStorage.removeItem(STORAGE_KEYS.GEMINI);
  groqInput.value = "";
  geminiInput.value = "";
  setPill(groqStatus, miniGroqStatus, "Not Set", "idle");
  setPill(geminiStatus, miniGeminiStatus, "Not Set", "idle");
});

// Subtitle Style Updater
function hexToRgba(hex, opacityPercent) {
  const cleanHex = hex.replace("#", "");
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacityPercent / 100})`;
}

function updateSubtitleStyle() {
  const size = subSizeInput.value;
  const opacity = subBgOpacityInput.value;
  const bgColor = subBgColorInput.value;
  const textColor = subTextColorInput.value;
  const delay = Number(subDelayInput.value);

  subSizeVal.textContent = `${size}px`;
  subBgOpacityVal.textContent = `${opacity}%`;
  subDelayVal.textContent = `${delay.toFixed(1)}s`;

  subtitleOverlay.style.fontSize = `${size}px`;
  subtitleOverlay.style.color = textColor;
  subtitleOverlay.style.backgroundColor = hexToRgba(bgColor, opacity);
  syncController.setDelay(delay);
}

[
  subSizeInput,
  subBgOpacityInput,
  subBgColorInput,
  subTextColorInput,
  subDelayInput,
].forEach((el) => {
  el.addEventListener("input", updateSubtitleStyle);
});

// Translate Action
translateBtn.addEventListener("click", async () => {
  const groqKey = (localStorage.getItem(STORAGE_KEYS.GROQ) || groqInput.value).trim();
  const geminiKey = (
    localStorage.getItem(STORAGE_KEYS.GEMINI) || geminiInput.value
  ).trim();
  const linkUrl = videoInput.value.trim();
  const localFile = localFileInput.files?.[0] || null;
  const targetLang = targetLangSelect.value;

  try {
    processStatus.textContent = "Resolving media source...";
    const media = await resolveMediaSource({ linkUrl, localFile });

    if (!media.isDirectMedia) {
      processStatus.textContent =
        "Social links (FB/TikTok) need a media extractor endpoint due to browser CORS/platform blocks. Try a direct video/audio URL or pick a local file.";
      return;
    }

    if (media.playableUrl) {
      videoPlayer.src = media.playableUrl;
    }

    processStatus.textContent = "Transcribing audio with Groq Whisper...";
    const segments = await transcribeAudioBlob(media.mediaBlob, groqKey);

    processStatus.textContent = `Translating ${segments.length} segments with Gemini...`;
    const translatedCues = await translateSegments(segments, targetLang, geminiKey);

    syncController.setCues(translatedCues);
    processStatus.textContent = `Done (${translatedCues.length} cues ready). Press Play on the video.`;
    videoPlayer.play().catch(() => {});
  } catch (err) {
    processStatus.textContent = `Error: ${err.message}`;
  }
});

// Init on Load
(async function init() {
  updateSubtitleStyle();

  const savedGroq = localStorage.getItem(STORAGE_KEYS.GROQ) || "";
  const savedGemini = localStorage.getItem(STORAGE_KEYS.GEMINI) || "";

  groqInput.value = savedGroq;
  geminiInput.value = savedGemini;

  if (!savedGroq && !savedGemini) {
    switchTab("setup-view");
  } else {
    if (savedGroq) await testGroqKey(savedGroq);
    if (savedGemini) await testGeminiKey(savedGemini);
  }
})();
