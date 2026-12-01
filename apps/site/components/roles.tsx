import { Bubble, BubbleContent } from "@metobe/ui/components/bubble";

import { BrandMark } from "@/components/brand-mark";
import { SectionHead } from "@/components/section-head";
import { ROLES } from "@/content/site";

// Four people, four ordinary asks: each card is a tiny exchange in the product's own look — the ask in the user's
// bubble, the outcome beside the mark.

export const Roles = () => (
  <section
    aria-labelledby="roles-title"
    className="bg-muted/40 border-y py-20 lg:py-28"
    id="roles"
  >
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <SectionHead
        id="roles-title"
        text={ROLES.text}
        accent={ROLES.accent}
        title={ROLES.title}
      />
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
        {ROLES.items.map((item) => (
          <li
            className="bg-background flex flex-col gap-4 rounded-2xl border p-5"
            data-spot
            key={item.role}
          >
            <h3 className="text-muted-foreground text-xs font-medium">
              {item.role}
            </h3>
            <Bubble align="end" variant="tinted">
              <BubbleContent>{item.ask}</BubbleContent>
            </Bubble>
            <div className="flex gap-2.5">
              <BrandMark className="mt-0.5 size-5 shrink-0 rounded-md text-[9px]" />
              <p className="text-sm leading-relaxed">{item.result}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
