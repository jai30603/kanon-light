import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const iconButtonVariants = cva(
  "inline-flex items-center justify-center rounded-[var(--radius-button)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default:
          "bg-surface-2 text-text hover:bg-elevated border border-border",
        primary:
          "bg-primary text-white hover:bg-primary-hover border border-primary/40",
        ghost: "text-text-secondary hover:bg-surface-2 hover:text-text",
        outline: "border border-border bg-surface text-text hover:bg-surface-2",
        danger:
          "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
      },
      size: {
        xs: "h-7 w-7 [&_svg]:size-3.5",
        sm: "h-8 w-8 [&_svg]:size-4",
        default: "h-9 w-9 [&_svg]:size-4",
        lg: "h-10 w-10 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface IconButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  "aria-label": string;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(iconButtonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
IconButton.displayName = "IconButton";
