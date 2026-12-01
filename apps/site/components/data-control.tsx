import { ArrowRight, Check } from "lucide-react";

import { SectionHead } from "@/components/section-head";
import { DATA } from "@/content/site";

// What happens to personal data, said plainly on the left and shown on the right as the substitution itself: what a
// person typed, and the label the model gets instead. A real table, so a reader hears it row by row.

const CHIP =
  "bg-primary/10 ring-primary/25 rounded px-1.5 py-0.5 font-mono text-[12px] whitespace-nowrap ring-1";

export const DataControl = () => (
  <section aria-labelledby="data-title" className="py-20 lg:py-28" id="data">
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
      <div>
        <SectionHead
          id="data-title"
          text={DATA.text}
          accent={DATA.accent}
          title={DATA.title}
        />
        <ul className="mt-8 space-y-3.5">
          {DATA.points.map((point) => (
            <li className="flex gap-3 leading-relaxed" key={point}>
              <Check className="text-sidebar-primary mt-1 size-4 shrink-0" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-card overflow-hidden rounded-2xl border shadow-[0_24px_60px_-28px_rgb(0_0_0/0.22)]">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Что Metobe прячет перед отправкой во внешнюю модель
          </caption>
          <thead className="text-muted-foreground border-b text-xs">
            <tr>
              <th className="px-5 py-3 font-normal" scope="col">
                В вашем тексте
              </th>
              <th className="w-6 p-0" scope="col">
                <span className="sr-only">становится</span>
              </th>
              <th className="px-5 py-3 font-normal" scope="col">
                Что видит модель
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {DATA.masks.map((row) => (
              <tr key={row.kind}>
                <td className="px-5 py-3">
                  <span className="text-muted-foreground block text-xs">
                    {row.kind}
                  </span>
                  <span className="break-all">{row.raw}</span>
                </td>
                <td aria-hidden className="p-0">
                  <ArrowRight className="text-muted-foreground size-3.5" />
                </td>
                <td className="px-5 py-3">
                  <span className={CHIP}>{row.masked}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted-foreground border-t px-5 py-3 text-xs">
          {DATA.maskNote}
        </p>
      </div>
    </div>
  </section>
);
