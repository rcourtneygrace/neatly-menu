/** Case- and accent-insensitive name match (SPEC 5.2). */
export function matchesSearch(name: string, query: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  return fold(name).includes(fold(query.trim()));
}
