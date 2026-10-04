import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-surface-2 border-border/40 animate-pulse rounded-none border",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
