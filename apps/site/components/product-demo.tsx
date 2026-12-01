"use client";

import { Button } from "@metobe/ui/components/button";
import { cn } from "@metobe/ui/lib/utils";
import {
  Brain,
  CalendarClock,
  ChartColumn,
  Pause,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { CSSProperties } from "react";

import { AppWindow } from "@/components/app-window";
import { PRODUCT, SCENES } from "@/content/site";
import type { SceneId } from "@/content/site";
import { SHOW_MS, useSceneCycle } from "@/lib/use-scene-cycle";

// The product under the first heading: a wide window of the real interface, with the four scenes as tabs above it.
// The scenes take turns while the window is on screen (lib/use-scene-cycle.ts); a pause button is always there.

export const SCENE_ICONS: Record<SceneId, typeof Brain> = {
  guard: ShieldCheck,
  memory: Brain,
  report: ChartColumn,
  task: CalendarClock,
};

/** The rail under the tab on show, filling while its scene plays. */
export const TabProgress = ({
  active,
  running,
}: {
  active: number;
  running: boolean;
}) => (
  <span
    aria-hidden
    className="tab-progress bg-sidebar-primary absolute inset-x-0 bottom-0 h-0.5"
    data-running={running}
    key={`${active}-${running}`}
    style={{ "--tab-duration": `${SHOW_MS}ms` } as CSSProperties}
  />
);

/** The honest line under every product window: real interface, made-up data. */
export const DemoNote = ({ className }: { className?: string }) => (
  <p
    className={cn(
      "text-muted-foreground/80 mt-4 text-center font-mono text-xs",
      className
    )}
  >
    {PRODUCT.note}
  </p>
);

export const ProductDemo = ({
  center = false,
  framed = false,
  note = true,
  tilt = true,
}: {
  /** Tabs and caption centred over the window, for a centred first screen. */
  center?: boolean;
  /** The window set in a soft outer frame, as on reui.io and cult-ui. */
  framed?: boolean;
  /** The line under the window; off where the screen around it is drawn by the variant itself. */
  note?: boolean;
  tilt?: boolean;
}) => {
  const { active, calm, running, stageProps, stopped, tabProps, toggle } =
    useSceneCycle(SCENES.length);
  const scene = SCENES[active] ?? SCENES[0];

  return (
    <div {...stageProps}>
      <div
        className={cn(
          "flex items-center gap-4",
          center ? "justify-center" : "justify-between"
        )}
      >
        <div
          aria-label="Сцены"
          className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:px-0"
          role="tablist"
        >
          {SCENES.map((s, i) => {
            const Icon = SCENE_ICONS[s.id];
            const selected = i === active;
            return (
              <button
                key={s.id}
                {...tabProps(i, "demo-panel", `demo-tab-${s.id}`)}
                className={cn(
                  "focus-visible:ring-ring/50 relative flex shrink-0 snap-start items-center gap-2 overflow-hidden rounded-full border px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-3",
                  selected
                    ? "bg-foreground text-background border-transparent"
                    : "bg-background/70 text-muted-foreground hover:text-foreground"
                )}
                type="button"
              >
                <Icon className="size-4 shrink-0" />
                {s.title}
                {selected && <TabProgress active={active} running={running} />}
              </button>
            );
          })}
        </div>
        {!calm && (
          <Button
            className="text-muted-foreground hidden shrink-0 gap-1.5 px-2 font-normal sm:inline-flex"
            onClick={toggle}
            size="sm"
            type="button"
            variant="ghost"
          >
            {stopped ? <Play /> : <Pause />}
            {stopped ? "Запустить показ" : "Остановить показ"}
          </Button>
        )}
      </div>
      <p
        className={cn(
          "text-muted-foreground mt-3 min-h-5 text-sm",
          center && "text-center"
        )}
      >
        {scene.text}
      </p>

      <div
        aria-labelledby={`demo-tab-${scene.id}`}
        className={cn(
          "focus-visible:ring-ring/50 mt-6 rounded-2xl outline-none focus-visible:ring-3",
          tilt && "tilt",
          framed &&
            "bg-muted/50 rounded-[1.75rem] border p-1.5 shadow-[0_1px_0_0_rgb(255_255_255/0.6)_inset] sm:p-2"
        )}
        id="demo-panel"
        role="tabpanel"
        tabIndex={0}
      >
        <AppWindow scene={scene.id} />
      </div>
      {note && <DemoNote />}
    </div>
  );
};
