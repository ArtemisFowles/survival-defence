/**
 * Calls back about 30 times a second, even while the page is hidden. Browsers stop drawing hidden pages
 * and slow their timers to a crawl, but leave those of workers alone. A game others are playing must go on.
 */
export function startHeartbeat(beat: () => void): void {
  try {
    const source = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }));
    new Worker(source).onmessage = beat;
  } catch {
    setInterval(beat, 33); // Better than nothing.
  }
}
