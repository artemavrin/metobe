import type { CSSProperties } from "react";

import { MANIFESTO } from "@/content/site";
import { nbsp } from "@/lib/typo";

// What the name means — «me to be», the person on their best working day — as one paragraph that lights up word by
// word while it crosses the screen (a CSS view timeline in site.css: no script, and every word simply stands lit where
// the browser cannot do it), then the three rules the product keeps so that the person stays the one in charge.

export const Manifesto = () => {
  const words = nbsp(MANIFESTO.text).split(" ");
  const count = words.length;
  return (
    <section
      aria-labelledby="manifesto-title"
      className="scroll-mt-16 py-20 lg:py-28"
      id="why"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2
          className="text-muted-foreground flex items-center gap-2 font-mono text-xs tracking-[0.06em] uppercase"
          id="manifesto-title"
        >
          <span className="bg-sidebar-primary size-1.5 rounded-full" />
          {MANIFESTO.label}
        </h2>
        <p className="manifesto mt-6 max-w-4xl text-[1.75rem] leading-[1.25] font-medium tracking-[-0.02em] sm:text-[2.5rem]">
          {words.map((word, i) => {
            // Each word lights within its own slice of the paragraph's passage across the screen.
            const start = 22 + (i / count) * 34;
            return (
              <span
                className="mw"
                // oxlint-disable-next-line react/no-array-index-key -- the words of a fixed text: the order is the identity
                key={i}
                style={
                  {
                    "--e": `${(start + 4).toFixed(2)}%`,
                    "--s": `${start.toFixed(2)}%`,
                  } as CSSProperties
                }
              >
                {i < count - 1 ? `${word} ` : word}
              </span>
            );
          })}
        </p>
        <ul className="mt-14 grid gap-8 sm:grid-cols-3">
          {MANIFESTO.tenets.map((tenet) => (
            <li className="border-t pt-5" key={tenet.label}>
              <p className="text-sidebar-primary font-mono text-xs tracking-[0.06em] uppercase">
                {tenet.label}
              </p>
              <p className="text-muted-foreground mt-3 leading-relaxed">
                {tenet.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
