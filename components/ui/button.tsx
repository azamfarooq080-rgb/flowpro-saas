import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568e8] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#3568e8] text-white shadow-sm hover:bg-[#2454d7]",
        secondary:
          "bg-[#eef4ff] text-[#2454d7] hover:bg-[#dfeaff]",
        outline:
          "border border-[#dfe5ef] bg-white text-[#40506b] hover:border-[#b9c8e2] hover:bg-[#fbfcff]",
        ghost:
          "text-[#40506b] hover:bg-[#eef4ff] hover:text-[#17243b]",
        destructive:
          "bg-[#dc2626] text-white hover:bg-[#b91c1c]",
        success:
          "bg-[#139b70] text-white hover:bg-[#0f825d]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { buttonVariants };
