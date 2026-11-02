export function initialsFromUsername(
  username: string | undefined | null,
): string {
  const u = (username ?? "").trim();
  if (!u) return "?";
  if (u.length <= 2) return u.toUpperCase();
  return u.slice(0, 2).toUpperCase();
}
