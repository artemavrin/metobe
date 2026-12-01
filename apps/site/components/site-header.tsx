"use client";

import { buttonVariants } from "@metobe/ui/components/button";
import { cn } from "@metobe/ui/lib/utils";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { SiteNav } from "@/components/site-nav";

/**
 * One bar across the top of the whole page: clear over the first screen, a translucent layer with a hairline once the
 * page has moved — content scrolls under it rather than behind an opaque strip.
 */
export const SiteHeader = ({
  overDark = false,
}: {
  /** The first screen under it is dark: the bar takes the dark tokens until the page moves. */
  overDark?: boolean;
}) => {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      setScrolled(window.scrollY > 8);
    };
    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color] duration-200",
        scrolled
          ? "bg-background/75 supports-[backdrop-filter]:bg-background/60 border-border backdrop-blur-xl"
          : "border-transparent",
        overDark && !scrolled && "dark text-foreground"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-8">
        <a
          className="mr-2 flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          href="#top"
        >
          <BrandMark />
          Metobe
        </a>
        <SiteNav className="hidden md:block" />
        <div className="ml-auto flex items-center gap-2">
          {/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- another zone of the domain (the cloud app): <Link> would prefetch and soft-navigate to a page this app does not have */}
          <a
            className={cn(
              buttonVariants({ size: "sm", variant: "ghost" }),
              "hidden sm:inline-flex"
            )}
            href="/login"
          >
            Войти
          </a>
          <a className={buttonVariants({ size: "sm" })} href="#top">
            Получить доступ
          </a>
        </div>
      </div>
    </header>
  );
};
