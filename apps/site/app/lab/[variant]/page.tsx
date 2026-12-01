import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HERO_NAMES, HERO_VARIANTS, HomeView } from "@/components/home-view";
import type { HeroVariant } from "@/components/home-view";

// The first-screen variants side by side, one page each, until one is chosen; then this route goes. Kept out of search.

export const dynamicParams = false;

export const generateStaticParams = () =>
  HERO_VARIANTS.map((variant) => ({ variant }));

export const metadata: Metadata = { robots: { follow: false, index: false } };

const isVariant = (value: string): value is HeroVariant =>
  (HERO_VARIANTS as readonly string[]).includes(value);

const LabPage = async ({ params }: PageProps<"/lab/[variant]">) => {
  const { variant } = await params;
  if (!isVariant(variant)) {
    notFound();
  }
  return (
    <>
      <HomeView variant={variant} />
      <nav
        aria-label="Варианты первого экрана"
        className="bg-background/90 fixed bottom-4 left-4 z-50 flex items-center gap-1 rounded-full border p-1 text-xs shadow-lg backdrop-blur"
      >
        {HERO_VARIANTS.map((v) => (
          <a
            aria-current={v === variant ? "page" : undefined}
            className="text-muted-foreground hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background rounded-full px-3 py-1.5 transition-colors"
            href={`/lab/${v}`}
            key={v}
          >
            {v.toUpperCase()} · {HERO_NAMES[v]}
          </a>
        ))}
      </nav>
    </>
  );
};

export default LabPage;
