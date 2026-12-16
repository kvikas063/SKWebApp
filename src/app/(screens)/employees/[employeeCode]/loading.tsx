import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading boundary for the employee detail route.
 *
 * Its main purpose is prefetching: a `<Link>` to `/employees/EMP001` on a list
 * screen stops here instead of rendering the whole detail page, so scrolling a
 * list of employees no longer costs one full server render per visible row.
 */
export default function EmployeeDetailLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading employee">
      <Skeleton className="h-4 w-36" />

      {/* Page header */}
      <div className="flex items-center gap-3">
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>

      {/* Hero profile card */}
      <div className="glass overflow-hidden rounded-2xl border p-6 sm:px-8 sm:py-7">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
          <Skeleton className="h-20 w-20 shrink-0 rounded-full sm:h-24 sm:w-24" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="glass space-y-3 rounded-2xl border p-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-24" />
          </div>
        ))}
      </div>

      {/* Tabs / tab content */}
      <div className="space-y-4">
        <Skeleton className="h-10 w-96 max-w-full rounded-lg" />
        <div className="glass rounded-2xl border p-6">
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
