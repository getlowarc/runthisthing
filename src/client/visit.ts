// What belongs to the page you're on, so none of it is left over when you go to another one
let now = 0, changes = 0;
let after: { turn: number; clean: () => void }[] = [];

/** Goes up each time you go somewhere */
export const turn = () => now;
export const nextTurn = () => ++now;

export const onLeave = (clean: () => void) => void after.push({ turn: now, clean });
/** For addEventListener, so the listener goes away with the page */
export const untilLeave = () => {
  const stop = new AbortController();
  onLeave(() => stop.abort());
  return stop.signal;
};
/** Cleans up after every page but the newest one */
export const leavePage = () => {
  const old = after.filter(a => a.turn !== now);
  after = after.filter(a => a.turn === now);
  for (const { clean } of old) clean();
};

/** Waits for something this page needs. If you leave first it never finishes, so it can't touch the next page */
export const here = <T>(wait: Promise<T>) => {
  const mine = now;
  return new Promise<T>((done, fail) => wait.then(got => { if (mine === now) done(got); }, error => { if (mine === now) fail(error); }));
};

/** Goes up when you change something, so anything loaded before that gets loaded again */
export const changed = () => changes;
export const change = () => ++changes;

/** Loads this page again without blanking it */
export const again = () => {
  change();
  if (window.navigation) navigation.navigate(location.href, { history: "replace", info: "again" });
  else location.reload();
};
