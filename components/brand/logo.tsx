import Link from "next/link";
import { cn } from "@/lib/utils";

export function FlowProLogo({
  dark = false,
  href = "/",
  compact = false,
}: {
  dark?: boolean;
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#72a7ff] to-[#3164ed] text-sm font-extrabold text-white shadow-[0_5px_14px_rgba(40,96,232,0.36)]">
        F
      </div>
      {!compact ? (
        <div className="leading-none">
          <span
            className={cn(
              "block font-[family-name:var(--font-heading)] text-[20px] font-extrabold tracking-[-0.04em]",
              dark ? "text-white" : "text-[#17243b]"
            )}
          >
            FlowPro
          </span>
          <span
            className={cn(
              "mt-0.5 block text-[9px] font-medium uppercase tracking-[1.4px]",
              dark ? "text-[#8fa0bd]" : "text-[#758198]"
            )}
          >
            Automate · Optimize · Grow
          </span>
        </div>
      ) : null}
    </Link>
  );
}
