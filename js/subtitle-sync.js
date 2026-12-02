export class SubtitleSyncController {
  constructor(videoElement, overlayElement) {
    this.video = videoElement;
    this.overlay = overlayElement;
    this.cues = [];
    this.delaySeconds = 0;

    this.onTimeUpdate = this.onTimeUpdate.bind(this);
    this.video.addEventListener("timeupdate", this.onTimeUpdate);
  }

  setCues(cues) {
    this.cues = Array.isArray(cues) ? cues : [];
    this.onTimeUpdate();
  }

  setDelay(seconds) {
    this.delaySeconds = Number(seconds) || 0;
    this.onTimeUpdate();
  }

  onTimeUpdate() {
    if (!this.cues.length) return;
    const adjustedTime = this.video.currentTime - this.delaySeconds;
    const activeCue = this.cues.find(
      (cue) => adjustedTime >= cue.start && adjustedTime <= cue.end
    );

    if (activeCue) {
      this.overlay.textContent = activeCue.text;
    } else {
      this.overlay.textContent = "";
    }
  }
}
