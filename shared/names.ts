/** Name matching used to confirm a student against the AMS record. */
export function nameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1); // drop initials like "K." so "K. Grace Kumari" == "Grace Kumari"
}

/**
 * True when every word the student typed (ignoring initials) appears in the registered name,
 * and they typed at least one real word. Order and extra registered words don't matter.
 */
export function namesMatch(typed: string, registered: string): boolean {
  const t = nameTokens(typed);
  const r = new Set(nameTokens(registered));
  if (!t.length || !r.size) return false;
  return t.every((w) => r.has(w));
}

export function sameClass(classType: unknown, allowed: string[]): boolean {
  const c = String(classType ?? '').trim().toLowerCase();
  return allowed.some((a) => a.trim().toLowerCase() === c);
}
