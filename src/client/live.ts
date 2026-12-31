// Hears when there's something new, so nothing has to keep asking. The server's side is src/server/live.ts

/** heard runs when something changes there, and after being cut off for a while. It waits until you're looking, and goes at most once every 2 seconds */
export function listen(at: string, heard: () => void) {
  const stopped = new AbortController(), { signal } = stopped;
  let socket: WebSocket | undefined, again = 0, beat = 0, tries = 0, was = false, news = false, wait = 0, last = -Infinity;
  const pass = () => {
    if (!news || wait || document.hidden) return;
    wait = window.setTimeout(() => {
      wait = 0;
      if (document.hidden) return;
      news = false;
      last = performance.now();
      heard();
    }, Math.max(Math.random() * 500, last + 2000 - performance.now())); // not everyone at the exact same time
  };
  const hear = () => { news = true; pass(); };
  const close = () => {
    clearInterval(beat);
    clearTimeout(again);
    if (socket) { socket.onclose = null; socket.close(); }
    socket = undefined;
  };
  const open = () => {
    close();
    const mine = socket = new WebSocket(`${location.origin.replace("http", "ws")}/api${at}/live`);
    let answered = true;
    const lost = () => {
      close();
      again = window.setTimeout(open, Math.min(2 ** tries++, 300) * 1000 * (1 + Math.random()));
    };
    mine.onopen = () => {
      if (was) hear(); // it could have missed something
      was = true;
      beat = window.setInterval(() => {
        if (!answered) return lost();
        answered = false;
        mine.send("ping");
      }, 50000);
    };
    mine.onmessage = e => {
      if (e.data !== "pong") return hear();
      answered = true;
      tries = 0;
    };
    mine.onclose = lost;
  };
  open();
  document.addEventListener("visibilitychange", pass, { signal });
  // browsers can't keep a page for Back while it's connected
  addEventListener("pagehide", close, { signal });
  addEventListener("pageshow", e => { if (e.persisted) open(); }, { signal });
  return { on: () => socket?.readyState === WebSocket.OPEN, stop: () => { stopped.abort(); clearTimeout(wait); close(); } };
}
