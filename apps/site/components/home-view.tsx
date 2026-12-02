import { Toaster } from "@metobe/ui/components/sonner";

import { AdminBlock } from "@/components/admin-block";
import { DataControl } from "@/components/data-control";
import { Faq } from "@/components/faq";
import { Features } from "@/components/features";
import { FinalCta } from "@/components/final-cta";
import { LiveHero } from "@/components/live-hero";
import { Manifesto } from "@/components/manifesto";
import { ModelsStrip } from "@/components/models-strip";
import { Plans } from "@/components/plans";
import { Roles } from "@/components/roles";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Spotlights } from "@/components/spotlights";
import type { HeroOption } from "@/content/site";

// The whole landing page around one of the first headings. While the heading is being chosen, / shows the first and
// /lab/<id> shows each of them in the same page.

export const HomeView = ({ option }: { option: HeroOption }) => (
  <>
    <SiteHeader />
    <main>
      <LiveHero option={option} />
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
    <Toaster position="bottom-right" />
  </>
);
