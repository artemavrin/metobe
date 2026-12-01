import { Plus } from "lucide-react";

import { SectionHead } from "@/components/section-head";
import { CONTACT_EMAIL, FAQ } from "@/content/site";

// Questions as native <details> sharing one name: the browser keeps one open at a time, keyboard and readers work
// without script.

export const Faq = () => (
  <section aria-labelledby="faq-title" className="py-20 lg:py-28" id="faq">
    <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-14">
      <div>
        <SectionHead id="faq-title" title={FAQ.title} />
        <p className="text-muted-foreground mt-4 leading-relaxed">
          Не нашли ответ? Напишите нам:{" "}
          <a
            className="text-foreground underline underline-offset-4"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
      <div className="divide-y border-y">
        {FAQ.items.map((item, i) => (
          <details className="group" key={item.q} name="faq" open={i === 0}>
            <summary className="focus-visible:ring-ring/50 flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-5 font-medium outline-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-out group-open:rotate-45 motion-reduce:transition-none" />
            </summary>
            <p className="text-muted-foreground -mt-1 pr-10 pb-5 leading-relaxed">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </div>
  </section>
);
