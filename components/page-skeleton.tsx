import { cn } from "@/lib/utils";

/** Tabs laid out in two columns on a laptop. */
const WIDE = ["Status", "Goals", "Budget", "Settings"];
/** Summary on the left, lists on the right, on a laptop. */
const SIDE = ["Spending", "Household", "Wishlist"];

/** Shown the moment a tab is tapped, while its content loads. */
export function PageSkeleton({
  title,
  rows = 3,
}: {
  title: string;
  rows?: number;
}) {
  // Same shape as the loaded page on a laptop: a summary band, then two columns.
  const wide = WIDE.includes(title);
  if (SIDE.includes(title))
    return (
      <main className="page-wide space-y-5" aria-busy="true">
        <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">{title}</h1>
        <div className="space-y-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[23rem_minmax(0,1fr)]">
          <div className="h-40 animate-pulse rounded-3xl border bg-card" />
          <div className="h-80 animate-pulse rounded-3xl border bg-card" />
        </div>
        <span className="sr-only" role="status">
          Loading {title}
        </span>
      </main>
    );
  return (
    <main className={cn("space-y-5", wide && "page-wide")} aria-busy="true">
      <div className="space-y-2">
        <h1 className="text-[2.125rem] font-bold leading-[1.05] tracking-tight">{title}</h1>
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
      </div>
      <div
        className={cn(
          "space-y-5",
          wide &&
            "lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:gap-y-8 lg:space-y-0",
        )}
      >
        <div className="space-y-5 lg:col-span-2">
          {title === "Goals" ? (
            <>
              <div className="h-80 animate-pulse rounded-2xl border bg-card p-4 lg:h-40">
                <div className="mb-4 h-4 w-28 rounded bg-muted" />
                <div className="h-20 rounded-xl bg-muted" />
                <div className="mt-4 h-28 rounded-xl bg-muted/60" />
              </div>
              <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-11 w-24 animate-pulse rounded-full bg-muted"
                  />
                ))}
              </div>
            </>
          ) : (
            <div
              className={cn(
                "h-10 animate-pulse rounded-lg bg-muted",
                wide && "lg:h-40 lg:rounded-[28px]",
              )}
            />
          )}
        </div>
        <div
          className={cn(
            "space-y-5",
            wide &&
              "lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0",
          )}
        >
          {Array.from({ length: rows }, (_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border bg-card"
            />
          ))}
        </div>
      </div>
      <span className="sr-only" role="status">
        Loading {title}
      </span>
    </main>
  );
}
