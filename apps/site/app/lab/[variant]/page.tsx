import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HomeView } from "@/components/home-view";
import { HERO_OPTIONS } from "@/content/site";

// The first headings side by side, one page each, until one is chosen; then this route goes. Kept out of search.

export const dynamicParams = false;

export const generateStaticParams = () =>
  HERO_OPTIONS.map((option) => ({ variant: option.id }));

export const metadata: Metadata = { robots: { follow: false, index: false } };

const LabPage = async ({ params }: PageProps<"/lab/[variant]">) => {
  const { variant } = await params;
  const option = HERO_OPTIONS.find((o) => o.id === variant);
  if (!option) {
    notFound();
  }
  return (
    <>
      <HomeView option={option} />
      <nav
        aria-label="Варианты заголовка"
        className="bg-background/90 fixed bottom-4 left-4 z-50 flex items-center gap-1 rounded-full border p-1 text-xs shadow-lg backdrop-blur"
      >
        {HERO_OPTIONS.map((o) => (
          <a
            aria-current={o.id === variant ? "page" : undefined}
            className="text-muted-foreground hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background rounded-full px-3 py-1.5 transition-colors"
            href={`/lab/${o.id}`}
            key={o.id}
          >
            {o.id.toUpperCase()} · {o.label}
          </a>
        ))}
      </nav>
    </>
  );
};

export default LabPage;
