import { AdminBlock } from "@/components/admin-block";
import { DataControl } from "@/components/data-control";
import { Faq } from "@/components/faq";
import { Features } from "@/components/features";
import { FinalCta } from "@/components/final-cta";
import { HeroCentered } from "@/components/heroes/hero-centered";
import { HeroDark } from "@/components/heroes/hero-dark";
import { HeroMe } from "@/components/heroes/hero-me";
import { HeroName } from "@/components/heroes/hero-name";
import { Manifesto } from "@/components/manifesto";
import { ModelsStrip } from "@/components/models-strip";
import { Plans } from "@/components/plans";
import { Roles } from "@/components/roles";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Spotlights } from "@/components/spotlights";

// The whole landing page around one of the first-screen variants. While a variant is being chosen, / shows the
// current pick and /lab/<variant> shows each of them in the same page.

export const HERO_VARIANTS = ["a", "b", "c", "d"] as const;
export type HeroVariant = (typeof HERO_VARIANTS)[number];

export const HERO_NAMES: Record<HeroVariant, string> = {
  a: "Лучший день",
  b: "Я …",
  c: "Тёмный",
  d: "me to be",
};

const FirstScreen = ({ variant }: { variant: HeroVariant }) => {
  switch (variant) {
    case "b": {
      return <HeroMe />;
    }
    case "c": {
      return <HeroDark />;
    }
    case "d": {
      return <HeroName />;
    }
    default: {
      return <HeroCentered />;
    }
  }
};

export const HomeView = ({ variant }: { variant: HeroVariant }) => (
  <>
    <SiteHeader overDark={variant === "c"} />
    <main>
      <FirstScreen variant={variant} />
      <ModelsStrip />
      <Manifesto />
      <Features />
      <DataControl />
      <AdminBlock />
      <Roles />
      <Plans />
      <Faq />
      <FinalCta />
    </main>
    <SiteFooter />
    <Spotlights />
  </>
);
