"use client";

import * as React from "react";
import { LibraryStatus, MediaType } from "@/lib/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Play,
  BookOpen,
  CheckCircle2,
  Clock,
  PauseCircle,
  XCircle,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatusSelectProps {
  status?: LibraryStatus | null;
  mediaType?: MediaType;
  onChange: (status: LibraryStatus) => void;
  className?: string;
  size?: "sm" | "default";
}

export function StatusSelect({
  status,
  mediaType = "anime",
  onChange,
  className,
  size = "default",
}: StatusSelectProps) {
  const isReading =
    mediaType === "manga" || mediaType === "manhwa" || mediaType === "novel";

  const statusOptions: {
    value: LibraryStatus;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    colorClass: string;
  }[] = [
    {
      value: isReading ? "reading" : "watching",
      label: isReading ? "Reading" : "Watching",
      icon: isReading ? BookOpen : Play,
      colorClass: "text-cyan",
    },
    {
      value: "completed",
      label: "Completed",
      icon: CheckCircle2,
      colorClass: "text-success",
    },
    {
      value: "plan_to",
      label: isReading ? "Plan to Read" : "Plan to Watch",
      icon: Clock,
      colorClass: "text-amber",
    },
    {
      value: "on_hold",
      label: "On Hold",
      icon: PauseCircle,
      colorClass: "text-muted",
    },
    {
      value: "dropped",
      label: "Dropped",
      icon: XCircle,
      colorClass: "text-danger",
    },
  ];

  const currentOption = statusOptions.find((opt) => opt.value === status);
  const Icon = currentOption?.icon || BookmarkIcon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={status ? "secondary" : "outline"}
          size={size}
          className={cn("min-w-[140px] justify-between gap-2", className)}
        >
          <div className="flex items-center gap-2 truncate">
            {currentOption ? (
              <Icon
                className={cn("h-4 w-4 shrink-0", currentOption.colorClass)}
              />
            ) : (
              <BookmarkIcon className="text-muted h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {currentOption ? currentOption.label : "Add to Library"}
            </span>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-48">
        {statusOptions.map((opt) => {
          const OptionIcon = opt.icon;
          const isSelected = opt.value === status;
          return (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex items-center gap-2 py-2 text-xs",
                isSelected && "bg-surface-2 font-semibold"
              )}
            >
              <OptionIcon className={cn("h-4 w-4", opt.colorClass)} />
              <span className="flex-1">{opt.label}</span>
              {isSelected && (
                <span className="bg-primary h-1.5 w-1.5 rounded-none" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BookmarkIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </svg>
  );
}
