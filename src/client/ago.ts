const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]] as const;

export function ago(date: Date) {
  const s = (+date - Date.now()) / 1000;
  const [unit, size] = units.find(([, n]) => -s >= n) ?? [];
  return unit ? words.format(Math.ceil(s / size!), unit) : "just now";
}
