/** Trims a text field; empty / whitespace-only becomes null (clears the column). */
export function cleanText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
