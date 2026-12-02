import { HeroButtons } from "@/components/access-dialog";
import { ProductDemo } from "@/components/product-demo";
import { HERO_FACTS } from "@/content/site";
import type { HeroOption } from "@/content/site";
import { rise } from "@/lib/motion";
import { nbsp } from "@/lib/typo";

// The first screen, quiet on purpose: a heading about the person, one line on what Metobe is, the request, three
// plain facts — and the product itself as the only picture. No glow, no grid, no badge, no highlighted words: the
// window of the real interface carries the screen, as on Linear and Vercel.

export const Hero = ({ option }: { option: HeroOption }) => (
  <section className="pt-36 pb-16 sm:pt-40 lg:pt-44 lg:pb-24" id="top">
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <h1
          {...rise(
            0,
            "text-[2.75rem] leading-[1.04] font-medium tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.5rem]"
          )}
        >
          {nbsp(option.title)}
        </h1>
        <p
          {...rise(
            70,
            "text-muted-foreground mt-6 max-w-[34rem] text-lg leading-relaxed text-pretty"
          )}
        >
          {nbsp(option.text)}
        </p>
        <div {...rise(140)}>
          <HeroButtons
            className="mt-9 justify-center"
            secondary={{ href: "#product", label: "Как это работает" }}
          />
        </div>
        <ul
          {...rise(
            200,
            "text-muted-foreground mt-8 flex flex-col items-center gap-x-2 gap-y-1 text-sm sm:flex-row sm:flex-wrap sm:justify-center"
          )}
        >
          {HERO_FACTS.map((fact, i) => (
            <li className="flex items-center gap-2" key={fact}>
              {i > 0 && (
                <span
                  aria-hidden
                  className="text-muted-foreground/50 hidden sm:inline"
                >
                  ·
                </span>
              )}
              {fact}
            </li>
          ))}
        </ul>
      </div>

      <div {...rise(260, "mt-16 scroll-mt-24 lg:mt-20")} id="product">
        <ProductDemo center framed tilt={false} />
      </div>
    </div>
  </section>
);
