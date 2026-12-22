// One line about money or learning at the top of Status, a new one each
// day (owner, 22 Dec 2026). Pure: callers pass today (IST).

const LINES = [
  "Small, steady steps build big things.",
  "Every rupee you keep is a choice you get to make later.",
  "Learning about money pays the best interest.",
  "Pay yourself first. Everything else can wait a moment.",
  "You don't need to be perfect, just consistent.",
  "Today's patience is tomorrow's freedom.",
  "A budget is a plan for your money, not a cage.",
  "Every debt paid off is a raise you give yourself.",
  "Know where your money goes, and you choose where it grows.",
  "Enough is a number worth knowing.",
  "Good money habits are a little boring. That's the point.",
  "Progress, not perfection.",
  "Your future self is counting on you today.",
  "Calm money beats clever money.",
  "Every bill paid on time is a quiet win.",
  "Money is a tool. Learn it, and it works for you.",
  "Little by little, a little becomes a lot.",
  "Growth rewards the patient.",
  "A money mistake is a lesson, not a verdict.",
  "Being rich is having choices.",
  "Check in, don't stress out.",
  "Spend on what you love. Cut what you don't notice.",
  "The best investment is in what you know.",
  "Slow and steady still wins.",
];

/** The line for a `yyyy-mm-dd` day: the same all day, a new one tomorrow. */
export function moneyLine(today: string): string {
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 864e5);
  return LINES[((day % LINES.length) + LINES.length) % LINES.length];
}
