// Card face colours you pick for each card. Dark enough for white text.
export const CARD_COLORS = {
  ink: ["#2a2f3a", "#0b0d12"],
  slate: ["#516074", "#1c2431"],
  ocean: ["#2552b8", "#0d1a3f"],
  teal: ["#11857a", "#06302c"],
  forest: ["#2d7a44", "#0b2614"],
  plum: ["#7b3fb3", "#2a1145"],
  wine: ["#a3264a", "#3d0918"],
  rose: ["#c2417a", "#4a0d2a"],
  sunset: ["#d0602a", "#5a1d0a"],
  gold: ["#b0841f", "#3d2a06"],
} as const;
export type CardColor = keyof typeof CARD_COLORS;
export const CARD_COLOR_KEYS = Object.keys(CARD_COLORS) as CardColor[];

/** The card's colour, or one picked by its place in the list until you choose. */
export function cardColor(
  color: string | null | undefined,
  index: number,
): CardColor {
  return color && color in CARD_COLORS
    ? (color as CardColor)
    : CARD_COLOR_KEYS[index % CARD_COLOR_KEYS.length];
}

export function cardFaceStyle(color: CardColor) {
  const [a, b] = CARD_COLORS[color];
  return { backgroundImage: `linear-gradient(135deg, ${a}, ${b})` };
}
