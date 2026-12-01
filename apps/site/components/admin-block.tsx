import { cn } from "@metobe/ui/lib/utils";
import { Check } from "lucide-react";

import { SectionHead } from "@/components/section-head";
import { ADMIN } from "@/content/site";

// The admin's side: a picture of the team's usage drawn from the product's own tokens (weeks as bars, each person's
// share of the week's limit), and in words what the admin sets — and what they never see.

/** A share of the limit that is close to running out reads amber, the rest in the brand colour. */
const NEAR = 80;

const Usage = () => (
  <div
    aria-hidden
    className="bg-card rounded-2xl border p-5 shadow-[0_24px_60px_-28px_rgb(0_0_0/0.22)] sm:p-6"
  >
    <div className="flex items-baseline justify-between">
      <p className="text-sm font-medium">Расход команды</p>
      <p className="text-muted-foreground text-xs">ноябрь</p>
    </div>
    <div className="mt-5 flex h-28 items-end gap-3">
      {ADMIN.weeks.map((week) => (
        <div
          className="flex h-full flex-1 flex-col justify-end gap-2"
          key={week.label}
        >
          <div
            className="bg-chart-1/85 w-full rounded-md"
            style={{ height: `${week.value}%` }}
          />
          <span className="text-muted-foreground text-center text-[11px] tabular-nums">
            {week.label}
          </span>
        </div>
      ))}
    </div>
    <p className="text-muted-foreground mt-6 border-t pt-4 text-xs">
      Лимит на неделю
    </p>
    <ul className="mt-3 space-y-3">
      {ADMIN.people.map((person) => (
        <li className="flex items-center gap-3 text-[13px]" key={person.name}>
          <span className="bg-muted text-muted-foreground inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-medium">
            {person.initials}
          </span>
          <span className="w-32 shrink-0 truncate">{person.name}</span>
          <span className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
            <span
              className={cn(
                "block h-full rounded-full",
                person.share >= NEAR ? "bg-warning" : "bg-sidebar-primary"
              )}
              style={{ width: `${person.share}%` }}
            />
          </span>
          <span className="text-muted-foreground w-9 shrink-0 text-right tabular-nums">
            {person.share}%
          </span>
        </li>
      ))}
    </ul>
  </div>
);

export const AdminBlock = () => (
  <section aria-labelledby="admin-title" className="py-20 lg:py-28" id="admin">
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
      <div className="lg:order-last">
        <SectionHead
          id="admin-title"
          text={ADMIN.text}
          accent={ADMIN.accent}
          title={ADMIN.title}
        />
        <ul className="mt-8 space-y-3.5">
          {ADMIN.points.map((point) => (
            <li className="flex gap-3 leading-relaxed" key={point}>
              <Check className="text-sidebar-primary mt-1 size-4 shrink-0" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
      <Usage />
    </div>
  </section>
);
