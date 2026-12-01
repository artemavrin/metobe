import { AdminBlock } from "@/components/admin-block";
import { DataControl } from "@/components/data-control";
import { Faq } from "@/components/faq";
import { Features } from "@/components/features";
import { FinalCta } from "@/components/final-cta";
import { Hero } from "@/components/hero";
import { LiveProduct } from "@/components/live-product";
import { Manifesto } from "@/components/manifesto";
import { ModelsStrip } from "@/components/models-strip";
import { Plans } from "@/components/plans";
import { Roles } from "@/components/roles";
import { SiteFooter } from "@/components/site-footer";
import { Spotlights } from "@/components/spotlights";
import { StickyBar } from "@/components/sticky-bar";

const HomePage = () => (
  <>
    <main>
      <StickyBar />
      <Hero />
      <ModelsStrip />
      <LiveProduct />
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

export default HomePage;
