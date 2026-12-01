import { HeroButtons } from "@/components/access-dialog";
import { Facts, GridLines, Pill, Rich } from "@/components/heroes/parts";
import { ProductDemo } from "@/components/product-demo";
import { HERO } from "@/content/site";
import { rise } from "@/lib/motion";

// Variant A — «Лучший день». Centred, after magicui, shadcnblocks and 21st.dev: a pill that leads to what the name
// means, one large heading, a line of copy with its key words in the text colour, two buttons, three facts, and the
// product in a soft frame. Behind the top: a still wash of the brand blue and a hairline grid.

const Wash = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
    <GridLines className="opacity-70" />
    <div className="absolute -top-40 left-1/2 h-[34rem] w-[60rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--sidebar-primary)_22%,transparent),transparent)] blur-2xl" />
    <div className="absolute top-10 left-[14%] h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgb(56_189_248/0.16),transparent)] blur-2xl" />
    <div className="absolute top-24 right-[12%] h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgb(129_140_248/0.16),transparent)] blur-2xl" />
  </div>
);

export const HeroCentered = () => (
  <section
    className="relative isolate overflow-hidden pt-32 pb-16 sm:pt-36 lg:pt-40 lg:pb-24"
    id="top"
  >
    <Wash />
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <Pill {...rise(0)} href="#why">
          {HERO.pill}
        </Pill>
        <h1
          {...rise(
            50,
            "mt-7 text-[2.65rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.75rem]"
          )}
        >
          {HERO.title}
        </h1>
        <p
          {...rise(
            110,
            "text-muted-foreground mt-6 max-w-xl text-lg leading-relaxed text-pretty"
          )}
        >
          <Rich text={HERO.text} />
        </p>
        <div {...rise(170)}>
          <HeroButtons
            className="mt-8 justify-center"
            secondary={{ href: "#product", label: "Как это работает" }}
          />
        </div>
        <div {...rise(220)}>
          <Facts className="mt-8 sm:justify-center" />
        </div>
      </div>

      <div {...rise(280, "mt-16 scroll-mt-24 lg:mt-20")} id="product">
        <ProductDemo center framed tilt={false} />
      </div>
    </div>
  </section>
);
