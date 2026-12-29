const parse = (version: string) => (/^\d+\.\d+\.\d+$/.test(version) ? version.split(".").map(Number) : null);

/** Whether `latest` is a later x.y.z release than `current`. */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parse(latest);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
}
