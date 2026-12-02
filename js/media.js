export async function resolveMediaSource({ linkUrl, localFile }) {
  if (localFile) {
    const objectUrl = URL.createObjectURL(localFile);
    return {
      playableUrl: objectUrl,
      mediaBlob: localFile,
      isDirectMedia: true,
    };
  }

  if (!linkUrl) {
    throw new Error("Please enter a video link or choose a local media file.");
  }

  const isDirect = /\.(mp4|webm|ogg|mp3|m4a|wav)(\?.*)?$/i.test(linkUrl);

  if (isDirect) {
    const response = await fetch(linkUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch media (${response.status}).`);
    }
    const blob = await response.blob();
    return {
      playableUrl: linkUrl,
      mediaBlob: blob,
      isDirectMedia: true,
    };
  }

  // Non-direct social platform links (e.g., FB / TikTok) require an external extractor
  // due to browser CORS & platform restrictions.
  return {
    playableUrl: null,
    mediaBlob: null,
    isDirectMedia: false,
  };
}
