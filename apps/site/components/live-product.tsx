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
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { AppWindow } from "@/components/app-window";
import { PRODUCT, SCENES } from "@/content/site";
import type { SceneId } from "@/content/site";

// «Как это выглядит в работе»: four scenes in the product's window, picked from a list beside it. They change by
// themselves while the block is on screen, and stop for good the moment a person touches the list — and for anyone
// who asked the system for less motion they never start. A pause button is always there.

const SHOW_MS = 7000;

const ICONS: Record<SceneId, typeof Brain> = {
  guard: ShieldCheck,
  memory: Brain,
  report: ChartColumn,
  task: CalendarClock,
};

export const LiveProduct = () => {
  const [active, setActive] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [stopped, setStopped] = useState(false);
  // Until the system answers, assume the careful setting: nothing plays before we know it may.
  const [calm, setCalm] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCalm(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const node = stage.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(Boolean(entry?.isIntersecting)),
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const running = onScreen && !engaged && !stopped && !calm;
  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = setInterval(
      () => setActive((i) => (i + 1) % SCENES.length),
      SHOW_MS
    );
    return () => clearInterval(timer);
  }, [running]);

  const pick = (index: number) => {
    setActive(index);
    setStopped(true);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = SCENES.length - 1;
    const keys: Record<string, number> = {
      ArrowDown: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      ArrowRight: active === last ? 0 : active + 1,
      ArrowUp: active === 0 ? last : active - 1,
      End: last,
      Home: 0,
    };
    const next = keys[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    pick(next);
    tabs.current[next]?.focus();
  };

  const scene = SCENES[active] ?? SCENES[0];

  return (
    <section className="py-20 lg:py-28" id="product">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div
          className="grid grid-cols-1 gap-8 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-14"
          onBlur={() => setEngaged(false)}
          onFocus={() => setEngaged(true)}
          onPointerEnter={() => setEngaged(true)}
          onPointerLeave={() => setEngaged(false)}
          ref={stage}
        >
          <div className="min-w-0">
            <h2 className="text-3xl leading-[1.1] font-semibold tracking-[-0.025em] text-balance">
              {PRODUCT.title} <span className="accent">{PRODUCT.accent}</span>
            </h2>
            <p className="text-muted-foreground mt-3 leading-relaxed">
              {PRODUCT.text}{" "}
              <span className="text-muted-foreground/80">{PRODUCT.note}</span>
            </p>
            <div
              aria-label="Сцены"
              aria-orientation="vertical"
              className="-mx-5 mt-8 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:mt-10 lg:scroll-px-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:border-l lg:px-0 lg:pb-0"
              role="tablist"
            >
              {SCENES.map((s, i) => {
                const Icon = ICONS[s.id];
                const selected = i === active;
                return (
                  <button
                    aria-controls="live-panel"
                    aria-selected={selected}
                    className={cn(
                      "group focus-visible:ring-ring/50 relative flex shrink-0 snap-start items-center gap-2.5 rounded-full border px-3.5 py-2.5 text-left transition-colors duration-150 outline-none focus-visible:ring-3",
                      "lg:w-full lg:items-start lg:gap-3.5 lg:rounded-none lg:rounded-r-xl lg:border-0 lg:py-3.5 lg:pr-3 lg:pl-5",
                      selected
                        ? "bg-foreground text-background lg:bg-muted/60 lg:text-foreground border-transparent"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                    id={`live-tab-${s.id}`}
                    key={s.id}
                    onClick={() => pick(i)}
                    onKeyDown={onKeyDown}
                    ref={(node) => {
                      tabs.current[i] = node;
                    }}
                    role="tab"
                    tabIndex={selected ? 0 : -1}
                    type="button"
                  >
                    {selected && (
                      <span
                        aria-hidden
                        className="tab-progress bg-sidebar-primary absolute inset-x-3 bottom-0 h-0.5 rounded-full lg:inset-x-auto lg:inset-y-0 lg:-left-px lg:h-auto lg:w-0.5"
                        data-running={running}
                        key={`${active}-${running}`}
                        style={
                          {
                            "--tab-duration": `${SHOW_MS}ms`,
                          } as React.CSSProperties
                        }
                      />
                    )}
                    <Icon
                      className={cn(
                        "size-4 shrink-0 lg:mt-0.5",
                        selected && "lg:text-sidebar-primary"
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium whitespace-nowrap lg:whitespace-normal">
                        {s.title}
                      </span>
                      <span
                        className={cn(
                          "mt-1 hidden text-[13px] leading-snug font-normal lg:block",
                          selected
                            ? "text-muted-foreground"
                            : "text-muted-foreground/80"
                        )}
                      >
                        {s.text}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {/* The chip row has no room for the sentence, so the chosen scene says it below */}
            <p className="text-muted-foreground mt-3 min-h-10 text-sm leading-snug lg:hidden">
              {scene.text}
            </p>
            {!calm && (
              <Button
                className="text-muted-foreground mt-2 gap-1.5 px-2 font-normal lg:mt-4 lg:ml-5"
                onClick={() => setStopped((v) => !v)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {stopped ? <Play /> : <Pause />}
                {stopped ? "Запустить показ" : "Остановить показ"}
              </Button>
            )}
          </div>

          <div
            aria-labelledby={`live-tab-${scene.id}`}
            className="tilt focus-visible:ring-ring/50 min-w-0 rounded-2xl outline-none focus-visible:ring-3"
            id="live-panel"
            role="tabpanel"
            tabIndex={0}
          >
            <AppWindow scene={scene.id} />
          </div>
        </div>
      </div>
    </section>
  );
};
