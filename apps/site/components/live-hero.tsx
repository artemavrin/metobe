"use client";

import { Button, buttonVariants } from "@metobe/ui/components/button";
import { Input } from "@metobe/ui/components/input";
import { toast } from "@metobe/ui/components/sonner";
import { cn } from "@metobe/ui/lib/utils";
import {
  ArrowUp,
  Brain,
  CalendarClock,
  ChartColumn,
  ListTodo,
  Mail,
  SquarePen,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";

import { AccessDialog } from "@/components/access-dialog";
import { BrandMark } from "@/components/brand-mark";
import { Scene } from "@/components/scenes";
import { BlackHole } from "@/components/sky/black-hole";
import { NightSky } from "@/components/sky/night-sky";
import { HERO_TITLE, LIVE, LIVE_TOASTS, SCENES } from "@/content/site";
import type { SceneId } from "@/content/site";
import { looksLikeEmail } from "@/lib/lead";
import { nbsp } from "@/lib/typo";
import { useReducedMotion } from "@/lib/use-reduced-motion";

// The first screen is the product's own empty chat. The window of the app is there from the start, clipped down to
// the composer; the page around it is the empty state — a heading and a few suggestions. Ask anything (or press Enter
// on the question the composer is typing by itself) and the clip opens to the whole window while the composer drops
// to the foot of the chat: the page turns into the product around the visitor's own words. The answer plays and a
// toast confirms what was done. Behind the empty chat is the product's own night sky, and its black hole. A question the scenes do not cover is
// answered with the request for access, inside the chat. Geometry and motion live in site.css (.live-*).

type Topic = SceneId | "lead";

const ICONS: Record<SceneId, typeof Brain> = {
  guard: Mail,
  memory: Brain,
  report: ChartColumn,
  task: CalendarClock,
};

// Which scene answers a typed question. Order matters: a mail about an invoice is the guard scene, not memory.
const TOPICS: readonly [SceneId, RegExp][] = [
  [
    "guard",
    /телефон|паспорт|персональн|скрыт|утечк|безопасн|письм|счёт|счет/iu,
  ],
  ["report", /продаж|выручк|отчёт|отчет|график|диаграм|цифр|регион|сколько/iu],
  ["task", /кажд|утр|расписан|сводк|ежеднев|еженедел|по понедельник/iu],
  ["memory", /обещ|забы|помн|напомн|упуст|договор/iu],
];

export const topicOf = (question: string): Topic =>
  TOPICS.find(([, pattern]) => pattern.test(question))?.[0] ?? "lead";

/** When each scene has finished playing, give or take: its toast comes after. */
const TOAST_AT: Record<SceneId, number> = {
  guard: 3000,
  memory: 2300,
  report: 3300,
  task: 2500,
};
/** The window's opening, in site.css; the answer starts as it lands. */
const OPEN_MS = 760;

/** The composer types the suggestions by itself while it is empty and the page waits. */
const useGhost = (lines: readonly string[], on: boolean) => {
  const [text, setText] = useState(lines[0] ?? "");
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    let line = 0;
    let shown = 0;
    let erasing = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = lines[line] ?? "";
      if (erasing) {
        shown -= 2;
        if (shown <= 0) {
          shown = 0;
          erasing = false;
          line = (line + 1) % lines.length;
          timer = setTimeout(tick, 380);
        } else {
          timer = setTimeout(tick, 18);
        }
      } else {
        shown += 1;
        if (shown >= full.length) {
          erasing = true;
          timer = setTimeout(tick, 2200);
        } else {
          timer = setTimeout(tick, 42 + Math.random() * 40);
        }
      }
      setText((lines[line] ?? "").slice(0, Math.max(shown, 0)));
    };
    // Start from the full first line, as rendered on the server, and move on from there.
    shown = (lines[0] ?? "").length;
    erasing = true;
    timer = setTimeout(tick, 2600);
    return () => clearTimeout(timer);
  }, [lines, on]);
  return text;
};

/** The model's side of the chat, as the scenes draw it. */
const ModelSays = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-2.5">
    <BrandMark className="mt-0.5 size-6 shrink-0 rounded-md text-[10px]" />
    <div className="min-w-0 flex-1 space-y-3 text-sm leading-relaxed">
      {children}
    </div>
  </div>
);

/** A question nobody scripted: the answer is the way in. */
const LeadReply = ({ onEmail }: { onEmail: (email: string) => void }) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState(false);
  return (
    <ModelSays>
      <p>{nbsp(LIVE.lead)}</p>
      <form
        className="flex max-w-md flex-col gap-2 sm:flex-row"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!looksLikeEmail(email)) {
            setError(true);
            return;
          }
          onEmail(email.trim());
        }}
      >
        <label className="sr-only" htmlFor="live-email">
          Рабочая почта
        </label>
        <Input
          aria-invalid={error}
          autoComplete="email"
          className="h-9 flex-1"
          id="live-email"
          inputMode="email"
          onChange={(event) => {
            setEmail(event.target.value);
            setError(false);
          }}
          placeholder="Рабочая почта"
          type="email"
          value={email}
        />
        <Button className="h-9 active:scale-[0.97]" type="submit">
          Получить доступ
        </Button>
      </form>
      {error && (
        <p className="text-destructive text-xs">
          Введите корректный рабочий email
        </p>
      )}
    </ModelSays>
  );
};

/** The visitor's own words, on the right. */
const Asked = ({ text }: { text: string }) => (
  <div className="flex justify-end">
    <p className="bg-primary/10 text-foreground max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2 text-sm">
      {text}
    </p>
  </div>
);

export const LiveHero = () => {
  const [mode, setMode] = useState<"chat" | "idle">("idle");
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState<{
    key: number;
    question: string;
    topic: Topic;
  }>();
  const [answerOn, setAnswerOn] = useState(false);
  const [access, setAccess] = useState<string>();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const composer = useRef<HTMLFormElement>(null);
  const reduce = useReducedMotion();
  const ghost = useGhost(LIVE.ghost, mode === "idle" && draft === "");

  const clear = () => {
    for (const t of timers.current) {
      clearTimeout(t);
    }
    timers.current = [];
  };
  useEffect(
    () => () => {
      for (const t of timers.current) {
        clearTimeout(t);
      }
    },
    [timers]
  );

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) {
      return;
    }
    clear();
    const topic = topicOf(text);
    const first = mode === "idle";
    setMode("chat");
    setDraft("");
    setAnswerOn(false);
    setAsked((prev) => ({ key: (prev?.key ?? 0) + 1, question: text, topic }));
    timers.current.push(
      setTimeout(() => setAnswerOn(true), first ? OPEN_MS : 60)
    );
    if (topic !== "lead") {
      const note = LIVE_TOASTS[topic];
      timers.current.push(
        setTimeout(
          () => toast.success(note.title, { description: note.description }),
          (first ? OPEN_MS : 60) + TOAST_AT[topic]
        )
      );
    }
  };

  const reset = () => {
    clear();
    setMode("idle");
    setAnswerOn(false);
    setDraft("");
  };

  // Escape closes the chat back to the empty page, as a new chat would.
  const chat = mode === "chat";
  useEffect(() => {
    if (!chat) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      for (const t of timers.current) {
        clearTimeout(t);
      }
      timers.current = [];
      setMode("idle");
      setAnswerOn(false);
      setDraft("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chat, timers]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft || (mode === "idle" ? ghost || (LIVE.ghost[0] ?? "") : ""));
  };

  const topic = asked?.topic;
  const current = SCENES.find((s) => s.id === topic);
  // A short word stays with the next one («С вами»), so the words that rise in one by one wrap as Russian type wants.
  const words = nbsp(HERO_TITLE).split(" ");

  return (
    <section
      className="relative isolate overflow-hidden pt-24 pb-10 sm:pt-28 lg:pb-16"
      id="top"
    >
      {/* The product's own sky behind a new chat: stars now and then fall onto the composer and bounce off it. It
          goes with the empty chat; so does the black hole — hold the pointer down on an empty spot. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 transition-opacity ease-out",
          chat ? "opacity-0 duration-200" : "opacity-100 delay-300 duration-500"
        )}
      >
        <NightSky composer={composer} />
      </div>
      {!(chat || reduce) && <BlackHole />}

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="live" data-mode={mode}>
          <div aria-hidden className="live-shadow" />

          {/* The app, clipped to the composer until the first question */}
          <div
            className="live-window bg-background overflow-hidden rounded-2xl border"
            inert={!chat}
          >
            <div className="grid h-full lg:grid-cols-[13.5rem_1fr]">
              <aside className="bg-sidebar text-sidebar-foreground hidden flex-col gap-0.5 border-r p-3 text-sm lg:flex">
                <div className="flex items-center gap-2.5 px-2 py-1.5">
                  <BrandMark className="size-6 rounded-md text-[10px]" />
                  <span className="font-semibold tracking-tight">Metobe</span>
                  <button
                    aria-label={LIVE.newChat}
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 ml-auto rounded-md p-1 outline-none focus-visible:ring-3 active:scale-[0.97]"
                    onClick={reset}
                    type="button"
                  >
                    <SquarePen className="size-4" />
                  </button>
                </div>
                <p className="text-muted-foreground px-2 pt-3 pb-1 text-xs">
                  Сегодня
                </p>
                {LIVE.suggestions.map((s) => {
                  const scene = SCENES.find((x) => x.id === s.scene);
                  return (
                    <button
                      className={cn(
                        "focus-visible:ring-ring/50 truncate rounded-lg px-2 py-1.5 text-left outline-none focus-visible:ring-3",
                        topic === s.scene
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60"
                      )}
                      key={s.scene}
                      onClick={() => ask(s.text)}
                      type="button"
                    >
                      {scene?.chat}
                    </button>
                  );
                })}
                <div className="mt-auto space-y-0.5 pt-3">
                  <div className="text-sidebar-foreground/70 flex items-center gap-2 rounded-lg px-2 py-1.5">
                    <ListTodo className="size-4" />
                    Задачи
                  </div>
                  <div className="text-sidebar-foreground/70 flex items-center gap-2 rounded-lg px-2 py-1.5">
                    <Brain className="size-4" />
                    Память
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5 border-t px-2 pt-3">
                    <span className="bg-muted text-muted-foreground inline-flex size-6 items-center justify-center rounded-full text-[10px] font-medium">
                      АК
                    </span>
                    <span className="truncate text-[13px]">Анна Ковалёва</span>
                  </div>
                </div>
              </aside>

              <div className="flex min-h-0 min-w-0 flex-col">
                <div className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
                  <p className="truncate text-sm font-medium">
                    {topic === "lead"
                      ? "Пробный доступ"
                      : (current?.chat ?? LIVE.newChat)}
                  </p>
                  <button
                    className="text-muted-foreground hover:text-foreground ml-auto rounded-md px-2 py-1 text-xs lg:hidden"
                    onClick={reset}
                    type="button"
                  >
                    {LIVE.newChat}
                  </button>
                </div>
                <div
                  aria-live="polite"
                  className="min-h-0 flex-1 overflow-hidden px-4 pt-5 pb-[calc(var(--ch)+28px)] sm:px-6"
                >
                  {answerOn && asked && (
                    <div
                      className="answer-in mx-auto flex max-w-[640px] flex-col gap-4"
                      key={asked.key}
                    >
                      {asked.topic !== "guard" && (
                        <Asked text={asked.question} />
                      )}
                      {asked.topic === "lead" ? (
                        <LeadReply onEmail={setAccess} />
                      ) : (
                        <Scene ask={false} id={asked.topic} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* The empty state: what the page says while it waits */}
          <div
            className="live-empty flex flex-col items-center justify-end px-2 pb-8 text-center"
            inert={chat}
          >
            <h1 className="text-[2.6rem] leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-6xl lg:text-[4.75rem]">
              {words.map((word, i) => (
                // oxlint-disable-next-line react/no-array-index-key -- the words of a fixed heading: the order is the identity
                <Fragment key={i}>
                  {i > 0 && " "}
                  <span
                    className="word-in"
                    style={{ "--i": i } as CSSProperties}
                  >
                    {word}
                  </span>
                </Fragment>
              ))}
            </h1>
            <p
              className="word-in text-muted-foreground mt-5 max-w-md text-base leading-relaxed text-pretty sm:text-lg"
              style={{ "--i": words.length + 1 } as CSSProperties}
            >
              {nbsp(LIVE.sub)}
            </p>
          </div>

          {/* The composer: the same field before and after, so the page never swaps it under the cursor */}
          <form
            className="live-composer bg-background flex items-center gap-2 rounded-2xl border py-2 pr-2 pl-4"
            onSubmit={onSubmit}
            ref={composer}
          >
            <label className="sr-only" htmlFor="live-ask">
              {LIVE.composer}
            </label>
            <div className="relative min-w-0 flex-1">
              <input
                autoComplete="off"
                className="placeholder:text-muted-foreground w-full bg-transparent text-[15px] outline-none"
                id="live-ask"
                onChange={(event) => setDraft(event.target.value)}
                placeholder={chat ? LIVE.composerChat : ""}
                value={draft}
              />
              {!(chat || draft) && (
                <span
                  aria-hidden
                  className="text-muted-foreground pointer-events-none absolute inset-0 flex items-center overflow-hidden [mask-image:linear-gradient(to_right,black_calc(100%_-_28px),transparent)] text-[15px] whitespace-nowrap"
                >
                  {ghost}
                  <span className="caret bg-foreground/60 ml-px inline-block h-4 w-px" />
                </span>
              )}
            </div>
            {!chat && (
              <kbd className="text-muted-foreground hidden rounded-md border px-1.5 py-0.5 font-sans text-[11px] sm:inline">
                Enter
              </kbd>
            )}
            <button
              aria-label="Спросить"
              className={cn(
                buttonVariants({ size: "icon" }),
                "size-9 shrink-0 rounded-full transition-transform duration-150 ease-out active:scale-[0.97]"
              )}
              type="submit"
            >
              <ArrowUp className="size-4" />
            </button>
          </form>

          {/* Suggestions under the composer */}
          <div className="live-chips px-2" inert={chat}>
            <ul className="flex flex-wrap justify-center gap-2">
              {LIVE.suggestions.map((s, i) => {
                const Icon = ICONS[s.scene];
                return (
                  <li
                    className="word-in"
                    key={s.scene}
                    style={{ "--i": words.length + 3 + i } as CSSProperties}
                  >
                    <button
                      className="bg-background/80 text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-[color,transform] duration-150 ease-out outline-none focus-visible:ring-3 active:scale-[0.97]"
                      onClick={() => ask(s.text)}
                      type="button"
                    >
                      <Icon className="size-3.5" />
                      {s.chip}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <p className="text-muted-foreground/80 mt-4 text-center font-mono text-xs">
          {LIVE.note}
        </p>
      </div>

      <AccessDialog
        email={access}
        onOpenChange={(open) => {
          if (!open) {
            setAccess(undefined);
          }
        }}
        open={access !== undefined}
      />
    </section>
  );
};
