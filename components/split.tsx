/**
 * A page's two columns on a laptop or desktop: the summary (hero card, quick
 * actions) stays in view on the left while the lists scroll on the right.
 * On a phone it is one column, summary first, exactly as before.
 * The page's <main> needs `page-wide` so the layout gives it the full width.
 */
export function Split({
  side,
  children,
}: {
  side: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="space-y-5 lg:sticky lg:top-8">{side}</div>
      <div className="min-w-0 space-y-5">{children}</div>
    </div>
  );
}
