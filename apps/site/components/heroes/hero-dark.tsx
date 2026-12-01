import { HeroButtons } from "@/components/access-dialog";
import { Facts, Pill, Rich } from "@/components/heroes/parts";
import { DemoNote, ProductDemo } from "@/components/product-demo";
import { HERO } from "@/content/site";
import { rise } from "@/lib/motion";

// Variant C — «Тёмный». After Linear: the first screen on near-black, the heading in two tones instead of a second
// face, the copy and the buttons on one line under it, and the product in its own dark theme crossing the edge into
// the light page — the window is half on the dark, half on the light. The header turns dark while it is over it.

const DARK_BAND = "bottom-[13rem] sm:bottom-[15rem]";

export const HeroDark = () => (
  <section
    className="relative isolate overflow-hidden pt-32 pb-16 sm:pt-36 lg:pt-40 lg:pb-24"
    id="top"
  >
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden bg-[#0b0c10] ${DARK_BAND}`}
    >
      {/* A beam from above and a blue light where the window starts */}
      <div className="absolute -top-56 left-1/2 h-[40rem] w-[70rem] max-w-[150vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.09),transparent)]" />
      <div className="absolute bottom-[-12rem] left-1/2 h-[28rem] w-[64rem] max-w-[150vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(37_99_235/0.35),transparent)] blur-2xl" />
      <div className="absolute inset-0 [background-image:linear-gradient(to_right,rgb(255_255_255/0.05)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_70%)] [background-size:96px_100%]" />
    </div>

    <div className="dark text-foreground mx-auto max-w-6xl px-5 sm:px-8">
      <Pill {...rise(0, "bg-white/5")} href="#why">
        {HERO.pill}
      </Pill>
      <h1
        {...rise(
          50,
          "mt-7 max-w-4xl text-[2.65rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl lg:text-[5rem]"
        )}
      >
        {"Каждый в\u00A0команде\u00A0— "}
        <span className="text-muted-foreground">{"в\u00A0лучшей форме"}</span>
      </h1>
      <div
        {...rise(
          110,
          "mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16"
        )}
      >
        <div>
          <p className="text-muted-foreground max-w-xl text-lg leading-relaxed text-pretty">
            <Rich text={HERO.text} />
          </p>
          <Facts className="mt-6" />
        </div>
        <HeroButtons
          className="lg:pb-1"
          secondary={{ href: "#why", label: "Почему Metobe" }}
        />
      </div>

      <div {...rise(200, "mt-14 scroll-mt-24 lg:mt-16")} id="product">
        <ProductDemo note={false} tilt={false} />
      </div>
    </div>
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <DemoNote />
    </div>
  </section>
);
