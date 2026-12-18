// born looks like 2010-04. We don't ask for the day, so the month you turn 13 doesn't count yet
export const oldEnough = (born: unknown, now = new Date()) => {
  const [, year, month] = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(born)) ?? [];
  const months = (now.getUTCFullYear() - +year!) * 12 + now.getUTCMonth() + 1 - +month!;
  return months > 13 * 12 && months < 120 * 12;
};
