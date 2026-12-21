/**
 * Net worth and savings over time for the Goals card's trend (owner, 21 Dec
 * 2026), from the daily history the database keeps whenever a holding or loan
 * changes. Savings is what you own (holdings), the same number the card's
 * "Own" shows. Today's point is the live number on the card, so the line ends
 * where the card does.
 */
export interface TrendPoint {
  day: string;
  own: number;
  owe: number;
}

export function netWorthTrend(
  rows: { day: string; assets: number; liabilities: number }[],
  today: string,
  live: { own: number; owe: number },
): TrendPoint[] {
  const byDay = new Map<string, TrendPoint>();
  for (const r of [...rows].sort((a, b) => a.day.localeCompare(b.day))) {
    if (r.day >= today) continue;
    byDay.set(r.day, { day: r.day, own: r.assets, owe: r.liabilities });
  }
  return [
    ...byDay.values(),
    { day: today, own: Math.round(live.own), owe: Math.round(live.owe) },
  ];
}
