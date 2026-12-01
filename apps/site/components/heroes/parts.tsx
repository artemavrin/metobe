import { cn } from "@metobe/ui/lib/utils";
import { ChevronRight, EyeOff, Server, Sparkles } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { HERO_FACTS } from "@/content/site";
import { nbsp } from "@/lib/typo";

// The small parts every first screen draws from, so the variants differ in idea and not in their details.

/** A line of copy with its **marked** words in the text colour and a heavier weight, as on magicui. */
export const Rich = ({ text }: { text: string }) =>
  nbsp(text)
    .split("**")
    .map((part, i) =>
      i % 2 ? (
        // oxlint-disable-next-line react/no-array-index-key -- the pieces of a fixed string: the order is the identity
        <strong className="text-foreground font-medium" key={i}>
          {part}
        </strong>
      ) : (
        part
      )
    );

/** The rounded announcement over the heading, leading further down the page. */
export const Pill = ({
  children,
  className,
  href,
  style,
}: {
  children: ReactNode;
  className?: string;
  href: string;
  style?: CSSProperties;
}) => (
  <a
    className={cn(
      "group bg-background/70 text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-2 rounded-full border py-1 pr-2.5 pl-1 text-[13px] shadow-[0_1px_2px_-1px_rgb(0_0_0/0.06)] backdrop-blur transition-colors duration-150 outline-none focus-visible:ring-3",
      className
    )}
    href={href}
    style={style}
  >
    <span className="bg-sidebar-primary/10 text-sidebar-primary rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide">
      me to be
    </span>
    {children}
    <ChevronRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
  </a>
);

const FACT_ICONS = [Server, Sparkles, EyeOff] as const;

/** The three facts in a row (a column on a phone), each with its own small icon. */
export const Facts = ({ className }: { className?: string }) => (
  <ul
    className={cn(
      "text-muted-foreground flex flex-col gap-x-6 gap-y-2 text-sm sm:flex-row sm:flex-wrap",
      className
    )}
  >
    {HERO_FACTS.map((fact, i) => {
      const Icon = FACT_ICONS[i] ?? Server;
      return (
        <li className="flex items-center gap-2" key={fact}>
          <Icon className="text-sidebar-primary size-4 shrink-0" />
          {fact}
        </li>
      );
    })}
  </ul>
);

/** Hairline squares under the top of the screen, fading out before the content ends. */
export const GridLines = ({ className }: { className?: string }) => (
  <div
    aria-hidden
    className={cn(
      "absolute inset-0 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black_20%,transparent_75%)] [background-size:72px_72px]",
      className
    )}
  />
);
