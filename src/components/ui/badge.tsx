import * as React from "react";
import { cn } from "@/lib/utils";

const Badge = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning";
  }
>(({ className, variant = "default", ...props }, ref) => {
  const variants = {
    default: "border-transparent bg-primary text-primary-foreground shadow-sm",
    secondary: "border-white/40 bg-secondary/80 text-secondary-foreground backdrop-blur-sm dark:border-white/10",
    destructive: "border-transparent bg-destructive text-destructive-foreground shadow-sm",
    outline: "glass-subtle text-foreground",
    success: "border-emerald-300/60 bg-emerald-500/15 text-emerald-700 backdrop-blur-sm dark:border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300",
    warning: "border-amber-300/60 bg-amber-500/15 text-amber-700 backdrop-blur-sm dark:border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300",
  };
  return (
    <div
      ref={ref}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        variants[variant],
        className
      )}
      {...props}
    />
  );
});
Badge.displayName = "Badge";

export { Badge };