import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-lg border border-[#dfe5ef] bg-white px-3 py-2 text-sm text-[#17243b] placeholder:text-[#8a95a9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568e8] focus-visible:border-[#3568e8] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";
