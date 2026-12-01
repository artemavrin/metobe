import { HeroLead } from "@/components/hero-lead";
import { Facts, GridLines } from "@/components/heroes/parts";
import { ProductDemo } from "@/components/product-demo";
import { HERO, NAME } from "@/content/site";
import { rise } from "@/lib/motion";
import { nbsp } from "@/lib/typo";

// Variant D — «me to be». The name is the picture: three words across the whole column, then taken apart as in a
// dictionary — who «me» is, what «to be» means, what Metobe does about it. The footer's wordmark answers it at the
// end of the page. The heading for search and screen readers says plainly what the product is.

export const HeroName = () => (
  <section
    className="relative isolate overflow-hidden pt-28 pb-16 sm:pt-32 lg:pt-36 lg:pb-24"
    id="top"
  >
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <GridLines />
    </div>
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <p
        {...rise(
          0,
          "text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tracking-[0.04em]"
        )}
      >
        <span className="text-foreground font-medium">metobe</span>
        <span>{NAME.phonetic}</span>
        <span>{NAME.origin}</span>
      </p>
      <h1 {...rise(50, "mt-3")}>
        <span aria-hidden className="name-display block">
          <span className="text-sidebar-primary">me</span> to be
        </span>
        <span className="sr-only">
          Metobe — ИИ-рабочее место для всей команды
        </span>
      </h1>

      <dl
        {...rise(
          120,
          "mt-8 grid gap-x-10 gap-y-6 border-t pt-6 sm:grid-cols-3 lg:mt-10"
        )}
      >
        {NAME.parts.map((part, i) => (
          <div key={part.term}>
            <dt className="flex items-baseline gap-3 font-mono text-xs tracking-[0.06em] uppercase">
              <span className="text-muted-foreground/70">0{i + 1}</span>
              <span className={i === 0 ? "text-sidebar-primary" : undefined}>
                {part.term}
              </span>
            </dt>
            <dd className="mt-3 text-lg leading-snug font-medium tracking-[-0.01em] text-pretty">
              {nbsp(part.text)}
            </dd>
          </div>
        ))}
      </dl>

      <div
        {...rise(
          180,
          "mt-12 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-16"
        )}
      >
        <Facts className="sm:flex-col" />
        <HeroLead note={HERO.note} />
      </div>

      <div {...rise(240, "mt-16 scroll-mt-24 lg:mt-20")} id="product">
        <ProductDemo />
      </div>
    </div>
  </section>
);
