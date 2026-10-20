import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const iconButtonVariants = cva(
  "inline-flex items-center justify-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default:
          "bg-surface-2 text-text hover:bg-elevated border border-border active:scale-95",
        primary:
          "bg-primary text-primary-foreground hover:bg-primary-hover border border-primary/20 active:scale-95",
        ghost:
          "text-text-secondary hover:bg-surface-2 hover:text-text active:scale-95",
        outline:
          "border border-border bg-surface text-text hover:bg-surface-2 active:scale-95",
        danger:
          "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25 active:scale-95",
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
