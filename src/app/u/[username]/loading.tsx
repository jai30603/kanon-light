import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div className="bg-background w-full flex-1 pb-16">
      <section className="border-border bg-surface/50 border-b px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <Skeleton className="h-16 w-16 rounded-[var(--radius-button)]" />
            <div className="w-full flex-1 space-y-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-12 w-full max-w-md" />
            </div>
          </div>

          <div className="border-border mt-6 grid grid-cols-2 gap-2.5 border-t pt-6 sm:grid-cols-5">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-[var(--radius-card)]" />
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-64 rounded-[var(--radius-button)]" />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[var(--radius-card)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
