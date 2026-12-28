/** Minutes after midnight from "8:45 PM", "20:45" or "8pm"; null when it isn't a time. */
export function parseClockTime(text: string): number | null {
  const match = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*(?:m\.?)?\s*$/i.exec(text);
  if (!match) return null;
  const [, h, m, half] = match;
  const minute = Number(m ?? 0);
  let hour = Number(h);
  if (minute > 59) return null;
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half.toLowerCase() === "p" ? 12 : 0);
  } else if (hour > 23 || m === undefined) {
    return null;
  }
  return hour * 60 + minute;
}
