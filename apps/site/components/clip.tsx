"use client";

import { cn } from "@metobe/ui/lib/utils";
import { useEffect, useRef, useState } from "react";

// A brand clip for a panel further down the page, loaded only when the panel comes near — a visitor who never scrolls
// this far downloads nothing. Wide screens only; reduced motion keeps the still.

/** Clip 5 by default: the true loop made for the request window. */
export const Clip = ({
  clip = 5,
  className,
}: {
  clip?: number;
  className?: string;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [mode, setMode] = useState<"none" | "still" | "video">("none");

  useEffect(() => {
    const node = box.current;
    if (!node) {
      return;
    }
    const wide = window.matchMedia("(min-width: 1024px)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const choose = () => {
      setNear(true);
      setMode(calm.matches ? "still" : "video");
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && wide.matches) {
          choose();
          observer.disconnect();
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-hidden
      className={cn("relative isolate overflow-hidden", className)}
      ref={box}
      style={{ clipPath: "polygon(22% 0, 100% 0, 100% 100%, 0 100%)" }}
    >
      {near && (
        <>
          {/* oxlint-disable-next-line nextjs/no-img-element -- a decorative still behind the video; no layout to optimise */}
          <img
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover"
            src={`/_site/brand/brand-${clip}.webp`}
          />
          {mode === "video" && (
            <video
              autoPlay
              className="absolute inset-0 -z-10 size-full object-cover"
              loop
              muted
              playsInline
              poster={`/_site/brand/brand-${clip}.webp`}
              src={`/_site/brand/brand-${clip}.webm`}
            />
          )}
        </>
      )}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0e0f14_0%,transparent_30%)]" />
    </div>
  );
};
