import * as React from "react";
import { Title } from "@/lib/types";
import { TitleCard } from "@/components/ui/title-card";
import { cn } from "@/lib/utils";

export interface TitleGridProps {
  items: Title[];
  className?: string;
  columns?: "compact" | "default";
}

export function TitleGrid({
  items,
  className,
  columns = "default",
}: TitleGridProps) {
  const colClasses =
    columns === "compact"
      ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
      : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

  return (
    <div className={cn("grid gap-3.5 sm:gap-4", colClasses, className)}>
      {items.map((item) => (
        <TitleCard key={item.id} title={item} />
      ))}
    </div>
  );
}
