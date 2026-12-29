// Holds in-memory object URLs for local video file uploads so switching between
// Monitoring Wall, Fullscreen Modal, Map Preview, and Fleet Manager preserves playback.
const localVideoMap = new Map();

export function setLocalVideoObjectUrl(cameraId, file) {
  if (!cameraId || !file) return null;
  const prev = localVideoMap.get(cameraId);
  if (prev?.objectUrl) {
    try {
      URL.revokeObjectURL(prev.objectUrl);
    } catch {
      // ignore revoke errors
    }
  }
  const objectUrl = URL.createObjectURL(file);
  const entry = { objectUrl, fileName: file.name, updatedAt: Date.now() };
  localVideoMap.set(cameraId, entry);
  window.dispatchEvent(new CustomEvent('wildwatch:localVideoChanged', { detail: { cameraId } }));
  return entry;
}

export function getLocalVideoEntry(cameraId) {
  return localVideoMap.get(cameraId) || null;
}

export function clearLocalVideoEntry(cameraId) {
  const prev = localVideoMap.get(cameraId);
  if (prev?.objectUrl) {
    try {
      URL.revokeObjectURL(prev.objectUrl);
    } catch {
      // ignore
    }
  }
  localVideoMap.delete(cameraId);
  window.dispatchEvent(new CustomEvent('wildwatch:localVideoChanged', { detail: { cameraId } }));
}
