import { Clip } from "@/components/clip";
import { LeadForm } from "@/components/lead-form";
import { FINAL } from "@/content/site";

// The page ends where it began: the request form on the dark panel with a clip, as on the first screen and the
// sign-in. The block switches to the dark tokens, so every field and button reads right on the panel.

export const FinalCta = () => (
  <section
    aria-labelledby="final-title"
    className="px-5 pb-20 sm:px-8 lg:pb-28"
    id="start"
  >
    <div className="dark text-foreground mx-auto grid max-w-6xl overflow-hidden rounded-3xl bg-[#0e0f14] lg:grid-cols-[minmax(0,1fr)_42%]">
      <div className="p-8 sm:p-12 lg:p-14">
        <LeadForm
          heading="h2"
          idPrefix="final"
          intro={
            <>
              <h2
                className="text-3xl leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
                id="final-title"
              >
                {FINAL.title} <span className="accent">{FINAL.accent}</span>
              </h2>
              <p className="text-muted-foreground mt-4 max-w-md text-lg leading-relaxed text-pretty">
                {FINAL.text}
              </p>
            </>
          }
        />
      </div>
      <Clip className="hidden min-h-[34rem] lg:block" />
    </div>
  </section>
);
