// Colours for a card's face on Cards, picked from the name you gave it.
// The owner's cards: SBI PhonePe navy, Amazon ICICI black, HDFC Millennia
// light blue, HSBC TravelOne dark grey. Anything else gets the dark hero look.

export function cardFace(label: string): string {
  const n = label.toLowerCase();
  if (n.includes("phonepe") || /\bsbi\b/.test(n))
    return "bg-gradient-to-br from-blue-900 to-blue-950 text-white";
  if (n.includes("amazon") || n.includes("icici"))
    return "bg-gradient-to-br from-neutral-800 to-black text-white";
  if (n.includes("millennia"))
    return "bg-gradient-to-br from-sky-200 to-sky-300 text-sky-950";
  if (n.includes("travelone") || n.includes("hsbc"))
    return "bg-gradient-to-br from-neutral-600 to-neutral-800 text-white";
  return "hero-card";
}
