import { buttonVariants } from "@metobe/ui/components/button";
import { cn } from "@metobe/ui/lib/utils";
import { EyeOff, Server, ShieldCheck } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { BrandPanel } from "@/components/brand-panel";
import { LeadForm } from "@/components/lead-form";
import { SiteNav } from "@/components/site-nav";
import { HERO } from "@/content/site";
import { rise } from "@/lib/motion";

// The first screen is the sign-in window made large: the same split — the person's side on the left, the dark panel
// with the clip on the right — so the page and the product speak in one voice from the first second.

const FACTS = [
  { icon: Server, text: "Облако — на серверах в России" },
  { icon: EyeOff, text: "Чаты не видит даже админ" },
  { icon: ShieldCheck, text: "Данные прячутся до модели" },
] as const;

export const Hero = () => (
  <section className="bg-background flex min-h-dvh lg:h-dvh" id="top">
    <div className="flex min-h-dvh flex-1 flex-col px-5 sm:px-8 lg:min-h-0 lg:overflow-y-auto lg:px-12">
      <header className="flex h-16 shrink-0 items-center gap-1 lg:h-20">
        <a
          className="mr-3 flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          href="#top"
        >
          <BrandMark />
          Metobe
        </a>
        <SiteNav className="hidden md:block" />
        {/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- another zone of the domain (the cloud app): <Link> would prefetch and soft-navigate to a page this app does not have */}
        <a
          className={cn(
            buttonVariants({ size: "sm", variant: "ghost" }),
            "ml-auto md:ml-2"
          )}
          href="/login"
        >
          Войти
        </a>
      </header>

      {/* Anchored to the top, not centred: the form grows by a step and the heading above it must not jump */}
      <div className="flex flex-1 items-start pt-[6vh] lg:pt-[17vh]">
        <div className="w-full max-w-xl pb-8">
          <LeadForm
            entrance
            intro={
              <>
                <h1
                  {...rise(
                    0,
                    "text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-5xl lg:text-[3.25rem]"
                  )}
                >
                  {HERO.title}
                </h1>
                <p
                  {...rise(
                    60,
                    "text-muted-foreground mt-5 max-w-[34rem] text-lg leading-relaxed text-pretty"
                  )}
                >
                  {HERO.text}
                </p>
              </>
            }
            note={HERO.note}
          />
        </div>
      </div>

      <footer className="shrink-0 py-6">
        <ul
          {...rise(
            220,
            "text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-xs"
          )}
        >
          {FACTS.map(({ icon: Icon, text }) => (
            <li className="flex items-center gap-2" key={text}>
              <Icon className="size-3.5 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
      </footer>
    </div>
    <BrandPanel />
  </section>
);
