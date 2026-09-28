import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 text-xs",
        className
      )}
    >
      <div className="text-text-secondary">
        Page{" "}
        <span className="text-text font-mono font-medium">{currentPage}</span>{" "}
        of <span className="text-text font-mono font-medium">{totalPages}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="mr-1 h-3.5 w-3.5" />
          Prev
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="ml-1 h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export interface LoadMoreProps {
  hasMore: boolean;
  isLoading?: boolean;
  onLoadMore: () => void;
  className?: string;
}

export function LoadMore({
  hasMore,
  isLoading = false,
  onLoadMore,
  className,
}: LoadMoreProps) {
  if (!hasMore) {
    return (
      <div
        className={cn(
          "text-muted py-4 text-center font-mono text-xs",
          className
        )}
      >
        — End of catalog —
      </div>
    );
  }

  return (
    <div className={cn("flex justify-center py-4", className)}>
      <Button
        variant="secondary"
        size="sm"
        disabled={isLoading}
        onClick={onLoadMore}
        className="min-w-[140px]"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading...
          </>
        ) : (
          "Load More"
        )}
      </Button>
    </div>
  );
}
