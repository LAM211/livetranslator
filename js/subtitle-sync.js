export class SubtitleSyncController {
  constructor(videoElement, overlayElement) {
    this.video = videoElement;
    this.overlay = overlayElement;
    this.cues = [];
    this.delaySeconds = 0;

    this.updateOverlay = this.updateOverlay.bind(this);
    this.video.addEventListener("timeupdate", this.updateOverlay);
    this.video.addEventListener("seeking", this.updateOverlay);
    this.video.addEventListener("play", this.updateOverlay);
    this.syncEmptyState();
  }

  syncEmptyState() {
    const hasText = Boolean(
      this.overlay.textContent && this.overlay.textContent.trim()
    );
    this.overlay.classList.toggle("empty", !hasText);
  }

  setCues(cues) {
    this.cues = Array.isArray(cues) ? cues : [];
    this.updateOverlay();
  }

  setDelay(seconds) {
    this.delaySeconds = Number(seconds) || 0;
    this.updateOverlay();
  }

  updateOverlay() {
    if (!this.cues.length) {
      this.overlay.textContent = "";
      this.syncEmptyState();
      return;
    }

    const adjustedTime = this.video.currentTime - this.delaySeconds;
    const activeCue = this.cues.find(
      (cue) => adjustedTime >= cue.start && adjustedTime <= cue.end
    );

    this.overlay.textContent = activeCue ? activeCue.text : "";
    this.syncEmptyState();
  }
}
