import { Skeleton } from "@/components/ui/skeleton";

export function RouteLoadingSkeleton({
  statCards = 4,
  rows = 6,
  variant = "list",
}: {
  statCards?: number;
  rows?: number;
  variant?: "list" | "grid" | "charts";
}) {
  const gridCols =
    statCards === 3
      ? "sm:grid-cols-3"
      : statCards === 5
      ? "sm:grid-cols-2 lg:grid-cols-5"
      : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>

      {statCards > 0 && (
        <div className={`grid gap-4 ${gridCols}`}>
          {Array.from({ length: statCards }).map((_, i) => (
            <div key={i} className="glass space-y-3 rounded-2xl border p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-20" />
                </div>
                <Skeleton className="h-12 w-12 rounded-2xl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {variant === "charts" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="glass space-y-4 rounded-2xl border p-6 lg:col-span-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
          <div className="glass space-y-4 rounded-2xl border p-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mx-auto h-44 w-44 rounded-full" />
          </div>
        </div>
      ) : variant === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="glass space-y-4 rounded-2xl border p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className="glass overflow-hidden rounded-2xl border">
          <div className="border-b px-6 py-4">
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="space-y-3 p-6">
            {Array.from({ length: rows }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
