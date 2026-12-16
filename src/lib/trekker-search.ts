const normalizeName = (value: string) => value.normalize('NFKC').trim().toLowerCase();

export function matchesTrekkerName(
  names: Record<string, string | undefined>,
  query: string,
): boolean {
  const needle = normalizeName(query);
  return !needle || Object.values(names).some((name) => name && normalizeName(name).includes(needle));
}
