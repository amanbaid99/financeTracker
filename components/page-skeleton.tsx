import { cn } from "@/lib/utils";

/** Tabs laid out in two columns on a laptop. */
const WIDE = ["Cards", "Goals", "Net worth", "Budget", "Settings"];

/** Shown the moment a tab is tapped, while its content loads. */
export function PageSkeleton({
  title,
  rows = 3,
}: {
  title: string;
  rows?: number;
}) {
  if (title === "Home")
    return (
      <main className="space-y-5" aria-busy="true">
        <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
        <div className="h-64 motion-safe:animate-pulse rounded-2xl border bg-card p-4">
          <div className="h-4 w-20 rounded bg-muted" />
          <div className="mt-3 h-9 w-44 rounded bg-muted" />
          <div className="mt-6 h-24 rounded-xl bg-muted/60" />
        </div>
        <div className="h-72 motion-safe:animate-pulse rounded-2xl border bg-card p-4">
          <div className="mb-4 h-4 w-28 rounded bg-muted" />
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-muted/60" />
            ))}
          </div>
        </div>
        <div className="h-40 motion-safe:animate-pulse rounded-2xl border bg-card" />
        <span className="sr-only" role="status">
          Loading Home
        </span>
      </main>
    );
  // Same shape as the loaded page on a laptop: a summary band, then two columns.
  const wide = WIDE.includes(title);
  return (
    <main className={cn("space-y-5", wide && "page-wide")} aria-busy="true">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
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
