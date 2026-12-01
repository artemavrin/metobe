"use client";

import { Button } from "@metobe/ui/components/button";
import { cn } from "@metobe/ui/lib/utils";
import { Pause, Play } from "lucide-react";
import { Fragment } from "react";
import type { CSSProperties } from "react";

import { AppWindow } from "@/components/app-window";
import { HeroLead } from "@/components/hero-lead";
import { GridLines, Rich } from "@/components/heroes/parts";
import { DemoNote, SCENE_ICONS, TabProgress } from "@/components/product-demo";
import { HERO, ME_TO_BE, NAME, SCENES } from "@/content/site";
import { rise } from "@/lib/motion";
import { useSceneCycle } from "@/lib/use-scene-cycle";

// Variant B — «Я …». The name read aloud: the heading speaks for the person, in the first person, and changes with the
// scene the product shows below — «Я прихожу на встречу с цифрами» over the report, «Я помню каждое обещание» over
// the memory. The scenes are tabs drawn as story bars (Linear's feature tabs, Instagram's stories). Screen readers get
// one steady heading; the changing line is for the eyes.

const Phrase = ({ shown, text }: { shown: boolean; text: string }) => {
  const words = text.split(" ");
  return (
    <span className="col-start-1 row-start-1" data-shown={shown}>
      {words.map((word, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- the words of a fixed line: the order is the identity
        <Fragment key={i}>
          {i > 0 && " "}
          <span
            className={cn("phrase-word", i === 0 && "text-sidebar-primary")}
            style={{ "--i": i } as CSSProperties}
          >
            {word}
          </span>
        </Fragment>
      ))}
    </span>
  );
};

export const HeroMe = () => {
  const { active, calm, running, stageProps, stopped, tabProps, toggle } =
    useSceneCycle(SCENES.length);
  const scene = SCENES[active] ?? SCENES[0];

  return (
    <section
      className="relative isolate overflow-hidden pt-32 pb-16 sm:pt-36 lg:pt-40 lg:pb-24"
      id="top"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <GridLines />
        <div className="absolute top-[40%] left-1/2 h-[36rem] w-[72rem] max-w-[130vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--sidebar-primary)_16%,transparent),transparent)] blur-2xl" />
      </div>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p
          {...rise(
            0,
            "text-muted-foreground flex flex-wrap items-center gap-x-2 font-mono text-xs tracking-[0.06em] uppercase"
          )}
        >
          <span className="bg-sidebar-primary size-1.5 rounded-full" />
          me to be
          <span className="text-muted-foreground/60">—</span>
          {NAME.short}
        </p>
        <h1
          {...rise(
            50,
            "mt-6 max-w-4xl text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.75rem]"
          )}
        >
          <span className="sr-only">
            Metobe — ИИ-рабочее место для всей команды
          </span>
          <span aria-hidden className="grid">
            {SCENES.map((s, i) => (
              <Phrase key={s.id} shown={i === active} text={ME_TO_BE[s.id]} />
            ))}
          </span>
        </h1>

        <div
          {...rise(
            120,
            "mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-16"
          )}
        >
          <p className="text-muted-foreground max-w-xl text-lg leading-relaxed text-pretty">
            <Rich text={HERO.text} />
          </p>
          <HeroLead note={HERO.note} />
        </div>

        <div
          {...stageProps}
          {...rise(200, "mt-14 scroll-mt-24 lg:mt-16")}
          id="product"
        >
          <div className="flex items-end gap-4">
            <div
              aria-label="Сцены"
              className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4"
              role="tablist"
            >
              {SCENES.map((s, i) => {
                const Icon = SCENE_ICONS[s.id];
                const selected = i === active;
                return (
                  <button
                    key={s.id}
                    {...tabProps(i, "demo-panel", `demo-tab-${s.id}`)}
                    className="group focus-visible:ring-ring/50 rounded-md text-left outline-none focus-visible:ring-3"
                    type="button"
                  >
                    <span className="bg-border relative block h-0.5 overflow-hidden rounded-full">
                      {selected && (
                        <TabProgress active={active} running={running} />
                      )}
                    </span>
                    <span
                      className={cn(
                        "mt-3 flex items-center gap-2 text-sm font-medium transition-colors duration-150",
                        selected
                          ? "text-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      {s.title}
                    </span>
                  </button>
                );
              })}
            </div>
            {!calm && (
              <Button
                aria-label={stopped ? "Запустить показ" : "Остановить показ"}
                className="text-muted-foreground hidden shrink-0 sm:inline-flex"
                onClick={toggle}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                {stopped ? <Play /> : <Pause />}
              </Button>
            )}
          </div>

          <div
            aria-labelledby={`demo-tab-${scene.id}`}
            className="tilt focus-visible:ring-ring/50 mt-6 rounded-2xl outline-none focus-visible:ring-3"
            id="demo-panel"
            role="tabpanel"
            tabIndex={0}
          >
            <AppWindow scene={scene.id} />
          </div>
          <DemoNote />
        </div>
      </div>
    </section>
  );
};
