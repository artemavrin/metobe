"use client";

import { Button } from "@metobe/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@metobe/ui/components/dialog";
import { Check } from "lucide-react";
import { useState } from "react";

import { LeadForm } from "@/components/lead-form";
import { PlanGlimpse } from "@/components/plan-glimpse";
import { SectionHead } from "@/components/section-head";
import { PLANS, PRICE_DIALOG } from "@/content/site";
import type { HostingId } from "@/lib/lead";

// The two ways to run Metobe, without prices (they are agreed per team and never written into this public repo).
// «Узнать цену» opens the same request as the first screen, in a dialog, with the plan already chosen.

export const Plans = () => {
  const [asking, setAsking] = useState<HostingId | null>(null);
  return (
    <section
      aria-labelledby="plans-title"
      className="py-20 lg:py-28"
      id="plans"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHead id="plans-title" text={PLANS.text} title={PLANS.title} />
        <ul className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-2">
          {PLANS.items.map((plan) => (
            <li
              className="bg-card flex flex-col rounded-2xl border p-6 sm:p-8"
              data-spot
              key={plan.title}
            >
              <h3 className="text-xl font-semibold tracking-tight">
                {plan.title}
              </h3>
              <p className="text-muted-foreground mt-2 leading-relaxed">
                {plan.text}
              </p>
              <PlanGlimpse hosting={plan.hosting} />
              <ul className="mt-6 flex-1 space-y-3 border-t pt-6">
                {plan.points.map((point) => (
                  <li
                    className="flex gap-3 text-[15px] leading-relaxed"
                    key={point}
                  >
                    <Check className="text-sidebar-primary mt-1 size-4 shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-8 h-10 w-full sm:w-auto sm:self-start sm:px-5"
                onClick={() => setAsking(plan.hosting)}
                type="button"
                variant="outline"
              >
                Узнать цену
              </Button>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-6 text-sm">{PLANS.note}</p>
      </div>

      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            setAsking(null);
          }
        }}
        open={asking !== null}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg sm:p-8">
          <div>
            <DialogTitle className="text-2xl font-semibold tracking-tight">
              {PRICE_DIALOG.title}
            </DialogTitle>
            <DialogDescription className="mt-2 text-base">
              {PRICE_DIALOG.text}
            </DialogDescription>
          </div>
          {asking && (
            <LeadForm
              defaultHosting={asking}
              heading="h3"
              idPrefix="price"
              key={asking}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};
