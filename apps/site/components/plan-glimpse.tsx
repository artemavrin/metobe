import { INSTALL_LINES } from "@/content/site";
import type { HostingId } from "@/lib/lead";

// A glimpse of the first minute with each plan: in the cloud you invite people, on your own server you run the
// installer. Pictures, not controls — hidden from readers, the card's text says the same.

const CloudGlimpse = () => (
  <div aria-hidden className="bg-background mt-6 rounded-xl border p-3">
    <div className="flex gap-2">
      <div className="text-muted-foreground flex h-8 flex-1 items-center rounded-lg border px-2.5 text-[13px]">
        anna@romashka.ru
      </div>
      <div className="bg-primary text-primary-foreground inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium">
        Пригласить
      </div>
    </div>
    <p className="text-muted-foreground mt-2.5 flex items-center gap-1.5 text-xs">
      <span className="bg-success size-1.5 rounded-full" />
      Вход по домену @romashka.ru включён
    </p>
  </div>
);

const SelfGlimpse = () => (
  <div
    aria-hidden
    className="mt-6 rounded-xl bg-[#0e0f14] px-4 py-3.5 font-mono text-[12.5px] leading-6 text-white/85"
  >
    <p>
      <span className="text-white/40">$</span> ./install.sh
    </p>
    {INSTALL_LINES.map((line) => (
      <p key={line}>
        <span className="text-emerald-400">✓</span> {line}
      </p>
    ))}
    <p>
      <span className="text-[#7aa2ff]">→</span> ссылка для первого входа
    </p>
    <p>
      <span className="text-white/40">$</span>{" "}
      <span className="caret inline-block h-3.5 w-[7px] translate-y-0.5 bg-white/80" />
    </p>
  </div>
);

export const PlanGlimpse = ({ hosting }: { hosting: HostingId }) =>
  hosting === "self" ? <SelfGlimpse /> : <CloudGlimpse />;
