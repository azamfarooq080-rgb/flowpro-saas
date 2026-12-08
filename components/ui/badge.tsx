import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#eef4ff] text-[#2454d7]",
        success: "bg-[#e8f8f1] text-[#12845f]",
        warning: "bg-[#fff5e6] text-[#b9791c]",
        purple: "bg-[#f1edff] text-[#7951ca]",
        danger: "bg-[#fef2f2] text-[#dc2626]",
        neutral: "bg-[#f1f5f9] text-[#475569]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
