"use client";

import { buttonVariants } from "@metobe/ui/components/button";
import { cn } from "@metobe/ui/lib/utils";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { SiteNav } from "@/components/site-nav";

/**
 * Appears when the first screen has scrolled away, so the way to the request is always one tap off. A translucent
 * layer over the content, not an opaque strip; hidden from keyboards and readers while it is out of sight.
 */
export const StickyBar = () => {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const hero = document.querySelector("#top");
    if (!hero) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setShown(!entry?.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={cn(
        "bg-background/80 supports-[backdrop-filter]:bg-background/70 fixed inset-x-0 top-0 z-40 border-b backdrop-blur-xl transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
        shown ? "translate-y-0" : "-translate-y-full"
      )}
      inert={!shown}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-5 sm:px-8">
        <a
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          href="#top"
        >
          <BrandMark />
          Metobe
        </a>
        <SiteNav className="ml-4 hidden md:block" />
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
    </div>
  );
};
