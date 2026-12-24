import { cn } from "@/lib/cn";

/** An artifact's saves as a row of marks, oldest first, the latest lit: how many versions it has, at a glance. */
export function VersionRun({ count, max = 14, hover = false, className }: { count: number; max?: number; hover?: boolean; className?: string }) {
  const shown = Math.max(1, Math.min(count, max));
  return (
    <span aria-hidden="true" data-version-run={count} className={cn("inline-flex h-3 shrink-0 items-end gap-[3px]", className)}>
      {Array.from({ length: shown }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-3 w-[2px] rounded-full",
            index === shown - 1 ? "bg-accent" : "bg-ink/[0.22]",
            hover && index !== shown - 1 && "transition-colors duration-(--dusk-duration-normal) ease-(--dusk-ease-out) group-hover:bg-ink/[0.34]",
          )}
        />
      ))}
    </span>
  );
}
