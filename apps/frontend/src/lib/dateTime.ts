export function formatDateTime24h(
  dateTimeIso: string | null | undefined,
  fallback: string = "TBD"
): string {
  if (!dateTimeIso) return fallback;

  const date = new Date(dateTimeIso);
  if (Number.isNaN(date.getTime())) return fallback;

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");

  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}
