import { Hero } from "@/components/hero";
import { LiveProduct } from "@/components/live-product";
import { ModelsStrip } from "@/components/models-strip";
import { StickyBar } from "@/components/sticky-bar";

const HomePage = () => (
  <main>
    <StickyBar />
    <Hero />
    <ModelsStrip />
    <LiveProduct />
  </main>
);

export default HomePage;
