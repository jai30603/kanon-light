import { Skeleton } from "@/components/ui/skeleton";
import { BrandMark } from "@/components/ui/brand-mark";

export default function Loading() {
  return (
    <div className="animate-fade-up w-full flex-1 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Hero Banner Skeleton */}
        <div className="glass space-y-4 rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:p-10">
          <div className="flex items-center gap-3">
            <BrandMark size={28} className="animate-pulse opacity-80" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-16" />
            </div>
          </div>
          <Skeleton className="h-10 w-3/4 max-w-md" />
          <Skeleton className="h-16 w-full max-w-xl" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-36" />
          </div>
        </div>

        {/* Row 1 Skeleton */}
        <div className="space-y-4">
          <Skeleton className="h-7 w-48" />
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="aspect-[2/3] w-full rounded-[var(--radius-panel)]" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
