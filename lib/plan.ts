// The plan on Status: points the owner writes, one per line. Pure.

/** Lines as points: list markers ("-", "•", "1.") and blank lines dropped. */
export function planPoints(text: string | null): string[] {
  return (text ?? "")
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}
