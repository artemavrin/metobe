"use client";

import { Bubble, BubbleContent } from "@metobe/ui/components/bubble";
import { cn } from "@metobe/ui/lib/utils";
import { Brain, CalendarClock, Check, LoaderCircle, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import type { SceneId } from "@/content/site";

// Four moments of a working day, played as the product plays them: the question, the model's steps, the answer.
// Each part comes in on its own delay, so a scene reads in order; reduced motion shows the finished scene at once.
// The data is invented — names, firms and figures belong to nobody.

const IN =
  "animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-none";

/** One part of a scene, coming in after `delay` ms. */
export const Stage = ({
  delay,
  children,
  className,
}: {
  delay: number;
  children: ReactNode;
  className?: string;
}) => (
  <div className={cn(IN, className)} style={{ animationDelay: `${delay}ms` }}>
    {children}
  </div>
);

export const UserSays = ({ children }: { children: ReactNode }) => (
  <Bubble align="end" variant="tinted">
    <BubbleContent>{children}</BubbleContent>
  </Bubble>
);

/** The answer's side: the mark of the product and what it says. */
export const ModelSays = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-2.5">
    <BrandMark className="mt-0.5 size-6 shrink-0 rounded-md text-[10px]" />
    <div className="min-w-0 flex-1 space-y-3 text-sm leading-relaxed">
      {children}
    </div>
  </div>
);

/** A step of the model's work: a spinner that hands over to a check, so the wait has a name. */
export const Step = ({
  done,
  children,
}: {
  done: number;
  children: ReactNode;
}) => (
  <div className="text-muted-foreground flex items-center gap-2 text-[13px]">
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <LoaderCircle
        className="step-spin absolute size-4"
        style={{ "--done": `${done}ms` } as CSSProperties}
      />
      <Check
        className="step-done size-4 text-emerald-600 dark:text-emerald-400"
        style={{ "--done": `${done}ms` } as CSSProperties}
      />
    </span>
    {children}
  </div>
);

export const Card = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "bg-card text-card-foreground rounded-xl border p-3.5 shadow-[0_1px_2px_-1px_rgb(0_0_0/0.06)]",
      className
    )}
  >
    {children}
  </div>
);

/* 1 · A chart from what a tool returned */

const REGIONS = [
  { name: "Москва", value: 18.4 },
  { name: "Санкт-Петербург", value: 9.7 },
  { name: "Казань", value: 6.2 },
  { name: "Екатеринбург", value: 5.1 },
] as const;
const MAX = 18.4;
const fmt = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1 });

const ReportScene = ({ ask }: { ask: boolean }) => (
  <>
    {ask && (
      <Stage delay={0}>
        <UserSays>Как шли продажи по регионам в ноябре?</UserSays>
      </Stage>
    )}
    <Stage delay={650}>
      <ModelSays>
        <Step done={900}>Запросил данные в CRM · 4 региона</Step>
      </ModelSays>
    </Stage>
    <Stage delay={1500}>
      <ModelSays>
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-medium">Продажи по регионам, ноябрь</p>
            <p className="text-muted-foreground text-xs">млн ₽</p>
          </div>
          <ul className="mt-3 space-y-2">
            {REGIONS.map((region, i) => (
              <li
                className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2.5 text-[13px] sm:grid-cols-[9rem_1fr_2.5rem]"
                key={region.name}
              >
                <span className="truncate">{region.name}</span>
                <span className="bg-muted h-2 overflow-hidden rounded-full">
                  <span
                    className="bar-grow bg-chart-1 block h-full rounded-full"
                    style={
                      {
                        "--base": "1700ms",
                        "--i": i,
                        width: `${(region.value / MAX) * 100}%`,
                      } as CSSProperties
                    }
                  />
                </span>
                <span className="text-right tabular-nums">
                  {fmt.format(region.value)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-3 text-xs">
            Цифры взяты из ответа CRM — модель их не переписывала
          </p>
        </Card>
      </ModelSays>
    </Stage>
    <Stage delay={2500}>
      <ModelSays>
        <p>Москва даёт почти половину выручки — 18,4 из 39,4 млн ₽.</p>
      </ModelSays>
    </Stage>
  </>
);

/* 2 · A task that runs by itself */

const TaskScene = ({ ask }: { ask: boolean }) => (
  <>
    {ask && (
      <Stage delay={0}>
        <UserSays>
          Каждый будний день в 9:00 присылай сводку новых заявок
        </UserSays>
      </Stage>
    )}
    <Stage delay={650}>
      <ModelSays>
        <p>
          Создал задачу. Итог каждого запуска придёт на почту, а если нового нет
          — я промолчу.
        </p>
        <Card>
          <div className="flex items-center gap-2.5">
            <span className="bg-muted text-muted-foreground inline-flex size-8 items-center justify-center rounded-lg">
              <CalendarClock className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">Сводка новых заявок</p>
              <p className="text-muted-foreground text-xs">
                Пн–Пт, 9:00 · следующий запуск завтра
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 text-xs">
              <span className="bg-success size-1.5 rounded-full" />
              Включена
            </span>
          </div>
        </Card>
      </ModelSays>
    </Stage>
    <Stage className="pt-1" delay={1700}>
      <div className="text-muted-foreground flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        Наутро, 9:00
        <span className="bg-border h-px flex-1" />
      </div>
    </Stage>
    <Stage delay={2200}>
      <Card className="flex items-start gap-3">
        <span className="bg-muted text-muted-foreground mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg">
          <Mail className="size-4" />
        </span>
        <div className="min-w-0 text-sm">
          <p className="font-medium">Сводка новых заявок</p>
          <p className="text-muted-foreground mt-0.5 leading-relaxed">
            12 новых, 3 без ответа дольше суток. Самая срочная — «Ромашка», ждёт
            счёт.
          </p>
        </div>
      </Card>
    </Stage>
  </>
);

/* 3 · What not to miss */

const PROMISES = [
  {
    from: "Из чата · 28 ноября",
    text: "Вы обещали Ольге Смирновой прислать договор до пятницы",
  },
  { from: "Из почты · вчера", text: "Дмитрий ждёт ответ по смете" },
] as const;

const MemoryScene = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <p>Доброе утро, Анна. Вот что сегодня не стоит упустить:</p>
      </ModelSays>
    </Stage>
    <Stage delay={600}>
      <ModelSays>
        <Card className="space-y-0 p-0">
          <div className="flex items-center gap-2 border-b px-3.5 py-2.5 text-xs font-medium">
            <Brain className="text-muted-foreground size-3.5" />
            Не упустить
          </div>
          <ul className="divide-y">
            {PROMISES.map((promise, i) => (
              <Stage delay={900 + i * 350} key={promise.text}>
                <li className="px-3.5 py-3">
                  <p className="text-sm leading-snug">{promise.text}</p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-muted-foreground text-xs">
                      {promise.from}
                    </span>
                    <span className="flex gap-1.5" aria-hidden>
                      <span className="rounded-md border px-2 py-1 text-xs">
                        Напомнить
                      </span>
                      <span className="rounded-md border px-2 py-1 text-xs">
                        Готово
                      </span>
                    </span>
                  </div>
                </li>
              </Stage>
            ))}
          </ul>
        </Card>
      </ModelSays>
    </Stage>
  </>
);

/* 4 · What went to the model */

const PARTS: readonly { raw: string; masked?: string }[] = [
  { raw: "Напиши письмо " },
  { masked: "[Человек 1]", raw: "Ивану Петрову" },
  { raw: " на " },
  { masked: "[Почта 1]", raw: "petrov@acme.ru" },
  { raw: " и напомни про счёт " },
  { masked: "[Счёт 1]", raw: "№4471" },
  { raw: ". Телефон: " },
  { masked: "[Телефон 1]", raw: "+7 912 345-67-89" },
  { raw: "." },
];

const VIEWS = [
  { id: "raw", label: "Как вы написали" },
  { id: "masked", label: "Что ушло в модель" },
] as const;

const GuardScene = () => {
  const [view, setView] = useState<"raw" | "masked">("raw");
  const [touched, setTouched] = useState(false);
  // The scene shows the switch by itself once, and stops the moment a person touches it.
  useEffect(() => {
    if (touched) {
      return;
    }
    const timer = setTimeout(() => setView("masked"), 2200);
    return () => clearTimeout(timer);
  }, [touched]);

  return (
    <>
      <Stage className="flex flex-col items-end gap-2" delay={0}>
        <fieldset className="bg-muted m-0 flex min-w-0 rounded-lg border-0 p-0.5 text-xs">
          <legend className="sr-only">Вид сообщения</legend>
          {VIEWS.map((v) => (
            <button
              aria-pressed={view === v.id}
              className={cn(
                "focus-visible:ring-ring/50 rounded-md px-2.5 py-1 transition-[background-color,color,box-shadow] duration-150 outline-none focus-visible:ring-3",
                view === v.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              key={v.id}
              onClick={() => {
                setTouched(true);
                setView(v.id);
              }}
              type="button"
            >
              {v.label}
            </button>
          ))}
        </fieldset>
        <Bubble align="end" variant="tinted">
          <BubbleContent className="grid">
            {/* Both readings share one cell, so the bubble never changes size while they swap */}
            <p
              aria-hidden={view !== "raw"}
              className={cn(
                "col-start-1 row-start-1 transition-[opacity,filter] duration-200 ease-out",
                view === "raw"
                  ? "opacity-100"
                  : "pointer-events-none opacity-0 blur-[2px]"
              )}
            >
              {PARTS.map((part, i) => (
                <span key={i}>{part.raw}</span>
              ))}
            </p>
            <p
              aria-hidden={view !== "masked"}
              className={cn(
                "col-start-1 row-start-1 transition-[opacity,filter] duration-200 ease-out",
                view === "masked"
                  ? "opacity-100"
                  : "pointer-events-none opacity-0 blur-[2px]"
              )}
            >
              {PARTS.map((part, i) =>
                part.masked ? (
                  <span
                    className="bg-primary/10 ring-primary/25 rounded px-1 py-px font-mono text-[12px] whitespace-nowrap ring-1"
                    key={i}
                  >
                    {part.masked}
                  </span>
                ) : (
                  <span key={i}>{part.raw}</span>
                )
              )}
            </p>
          </BubbleContent>
        </Bubble>
      </Stage>
      <Stage delay={700}>
        <ModelSays>
          <Step done={900}>Готовлю письмо по меткам</Step>
        </ModelSays>
      </Stage>
      <Stage delay={1500}>
        <ModelSays>
          <p>Черновик готов. В нём уже настоящие значения:</p>
          <Card className="text-[13px] leading-relaxed">
            <p className="text-muted-foreground">
              Кому:{" "}
              <span className="text-foreground">
                Иван Петров &lt;petrov@acme.ru&gt;
              </span>
            </p>
            <p className="text-muted-foreground">
              Тема: <span className="text-foreground">Счёт №4471</span>
            </p>
            <p className="mt-2">
              Иван, добрый день! Напоминаю про счёт №4471. Подскажите, когда
              ждать оплату?
            </p>
          </Card>
        </ModelSays>
      </Stage>
    </>
  );
};

/**
 * One scene. `ask={false}` leaves out the question the report and the task open with, for a page that shows the
 * visitor's own words instead; the memory scene opens with the model, and the guard scene's message is its subject.
 */
export const Scene = ({ id, ask = true }: { id: SceneId; ask?: boolean }) => {
  switch (id) {
    case "report": {
      return <ReportScene ask={ask} />;
    }
    case "task": {
      return <TaskScene ask={ask} />;
    }
    case "memory": {
      return <MemoryScene />;
    }
    case "guard": {
      return <GuardScene />;
    }
    default: {
      return null;
    }
  }
};
