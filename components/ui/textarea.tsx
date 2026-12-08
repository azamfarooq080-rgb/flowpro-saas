import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[88px] w-full rounded-lg border border-[#dfe5ef] bg-white px-3 py-2 text-sm text-[#17243b] placeholder:text-[#8a95a9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568e8] focus-visible:border-[#3568e8] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
