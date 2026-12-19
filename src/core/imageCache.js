// Share decoded images between the briefing, map, dialogue and combat renderer.
const images = new Map();

// Requests that failed throughout a longer disconnection need a fresh attempt.
if (typeof window !== 'undefined') window.addEventListener('online', () => {
  for (const [src, image] of images) {
    if (image.complete && !image.naturalWidth) image.src = src;
  }
});

export function loadBattleImage(src, priority) {
  if (!src) return null;
  let image = images.get(src);
  if (!image) {
    image = new Image();
    images.set(src, image);
    if (priority) image.fetchPriority = priority;
    let failures = 0;
    image.addEventListener('load', () => { failures = 0; });
    image.addEventListener('error', () => {
      // Drawing runs every frame. Only a failed network attempt schedules a retry.
      if (++failures > 2 || navigator.onLine === false) return;
      setTimeout(() => {
        if (image.complete && !image.naturalWidth) image.src = src;
      }, failures === 1 ? 300 : 1500);
    });
    image.src = src;
  } else if (priority === 'high') {
    image.fetchPriority = 'high';
    if (image.complete && !image.naturalWidth) image.src = src;
  }
  return image;
}
