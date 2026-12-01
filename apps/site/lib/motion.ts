import { cn } from "@metobe/ui/lib/utils";

/**
 * A short rise of one part of the first screen, after `delay` ms: nothing to wait for, the part is there from the first
 * frame and only settles. Spread it on an element; reduced motion keeps the fade and drops the movement.
 */
export const rise = (delay: number, className?: string) => ({
  className: cn(
    "animate-in fade-in slide-in-from-bottom-2 fill-mode-both motion-reduce:slide-in-from-bottom-0 duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]",
    className
  ),
  style: { animationDelay: `${delay}ms` },
});

/** A step of a form coming in: from the right going on, from the left going back; ease-out, quick. */
export const stepEnter = (back = false) =>
  cn(
    "animate-in fade-in fill-mode-both motion-reduce:slide-in-from-left-0 motion-reduce:slide-in-from-right-0 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
    back ? "slide-in-from-left-4" : "slide-in-from-right-4"
  );
