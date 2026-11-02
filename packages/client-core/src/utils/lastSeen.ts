export function formatLastSeen(
  input: string | null | undefined,
): string | null {
  if (!input) return null;
  const ts = new Date(input).getTime();
  if (Number.isNaN(ts)) return null;

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));

  if (diffSec < 60) return "був(-ла) щойно";
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `був(-ла) ${m} хв тому`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `був(-ла) ${h} год тому`;
  }
  if (diffSec < 86400 * 7) {
    const d = Math.floor(diffSec / 86400);
    return `був(-ла) ${d} д тому`;
  }
  return `був(-ла) ${new Date(ts).toLocaleDateString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
  })}`;
}
