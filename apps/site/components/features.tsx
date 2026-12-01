import {
  Brain,
  CalendarClock,
  ChartColumn,
  Mail,
  Plug,
  SquareTerminal,
} from "lucide-react";

import { SectionHead } from "@/components/section-head";
import { FEATURES } from "@/content/site";

// Six things Metobe does besides answering, as cells of one grid divided by hairlines — the way the product lays out
// its settings — rather than six floating cards.

const ICONS = {
  chart: ChartColumn,
  code: SquareTerminal,
  mail: Mail,
  memory: Brain,
  plug: Plug,
  task: CalendarClock,
} as const;

export const Features = () => (
  <section
    aria-labelledby="features-title"
    className="py-20 lg:py-28"
    id="features"
  >
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <SectionHead
        id="features-title"
        text={FEATURES.text}
        accent={FEATURES.accent}
        title={FEATURES.title}
      />
      <ul className="bg-border mt-12 grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
        {FEATURES.items.map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <li className="bg-background p-6 sm:p-8" data-spot key={item.title}>
              <span className="bg-background inline-flex size-9 items-center justify-center rounded-lg border shadow-[0_1px_2px_-1px_rgb(0_0_0/0.08)]">
                <Icon className="text-sidebar-primary size-4.5" />
              </span>
              <h3 className="mt-5 font-semibold tracking-tight">
                {item.title}
              </h3>
              <p className="text-muted-foreground mt-2 text-[15px] leading-relaxed text-pretty">
                {item.text}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);
