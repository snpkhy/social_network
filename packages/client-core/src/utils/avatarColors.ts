export const AVATAR_COLORS = [
  "bg-gradient-to-br from-violet-400 to-fuchsia-400",
  "bg-gradient-to-br from-blue-400 to-indigo-400",
  "bg-gradient-to-br from-pink-400 to-rose-400",
] as const;

export function getAvatarColorClass(displayName: string): string {
  const index = displayName.charCodeAt(0) % AVATAR_COLORS.length;
  // Порожнє ім'я дає NaN — тоді перший колір.
  return AVATAR_COLORS[index] ?? AVATAR_COLORS[0];
}
