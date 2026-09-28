import { Skeleton } from "@/components/ui/skeleton";

export default function TitleLoading() {
  return (
    <div className="bg-background w-full flex-1 pb-12">
      {/* Hero Skeleton */}
      <section className="border-border bg-surface/50 border-b px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 md:flex-row">
          <Skeleton className="mx-auto aspect-[2/3] w-44 shrink-0 rounded-[var(--radius-card)] md:mx-0 md:w-56" />
          <div className="w-full flex-1 space-y-4">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-16" />
            </div>
            <Skeleton className="h-9 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-20" />
            </div>
            <div className="flex gap-3 pt-4">
              <Skeleton className="h-10 w-36" />
              <Skeleton className="h-10 w-36" />
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid Skeleton */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Skeleton className="h-32 w-full rounded-[var(--radius-card)]" />
          <Skeleton className="h-48 w-full rounded-[var(--radius-card)]" />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <Skeleton className="h-64 w-full rounded-[var(--radius-panel)]" />
          <Skeleton className="h-48 w-full rounded-[var(--radius-panel)]" />
        </div>
      </div>
    </div>
  );
}
