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
  CornerDownRight,
  ListTodo,
  Mail,
  Pause,
  SquarePen,
} from "lucide-react";
import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import type { CSSProperties, FormEvent, RefObject } from "react";

import { AccessDialog } from "@/components/access-dialog";
import { BrandMark } from "@/components/brand-mark";
import { REPLIES, ReplyBody, chipDelay } from "@/components/live-replies";
import type { ReplyId } from "@/components/live-replies";
import { ModelSays } from "@/components/scenes";
import { BlackHole } from "@/components/sky/black-hole";
import { NightSky } from "@/components/sky/night-sky";
import { HERO_TITLE, LIVE, SCENES } from "@/content/site";
import type { SceneId } from "@/content/site";
import { looksLikeEmail } from "@/lib/lead";
import { nbsp } from "@/lib/typo";
import { useReducedMotion } from "@/lib/use-reduced-motion";

// The first screen is the product's own empty chat. The window of the app is there from the start, clipped down to
// the composer; the page around it is the empty state — a heading and a few suggestions. Ask anything (or press Enter
// on the question the composer is typing by itself) and the clip opens to the whole window while the composer drops
// to the foot of the chat: the page turns into the product around the visitor's own words. Then it is a conversation:
// every answer offers the next step (components/live-replies.tsx) — the report becomes a weekly task, the promise a
// reminder, the answer a letter — and the toast confirms what was done. Left alone on screen for a few seconds, the
// chat plays such a conversation by itself, typing into the composer; any touch hands it over. Behind the empty chat
// are the product's own night sky and black hole. Scripted throughout: no model runs here, and a question nothing
// answers is answered with the request for access. Geometry and motion live in site.css (.live-*).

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
  ["report", /продаж|выручк|отчёт|отчет|график|диаграм|цифр|регион/iu],
  ["task", /кажд|утр|расписан|сводк|ежеднев|еженедел|по понедельник/iu],
  ["memory", /обещ|забы|помн|напомн|упуст|договор/iu],
];

export const topicOf = (question: string): SceneId | "lead" =>
  TOPICS.find(([, pattern]) => pattern.test(question))?.[0] ?? "lead";

/** The window's opening, in site.css; the answer starts as it lands. */
const OPEN_MS = 760;
/** Left alone this long on screen, the chat starts playing by itself. */
const IDLE_MS = 6500;
/** What the chat plays by itself: a report that becomes a weekly task, then a promise that becomes a reminder and a
 * letter. */
const SHOW: readonly ReplyId[] = [
  "report",
  "compare",
  "weekly",
  "memory",
  "remind",
  "draft",
  "send",
];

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

interface Turn {
  key: number;
  id: ReplyId;
  text: string;
}

const sleep = (ms: number) =>
  // oxlint-disable-next-line promise/avoid-new -- a timer as a promise: the steps of the show await it
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Left alone on screen (more than half of the stage in view, the tab visible) for IDLE_MS, the chat plays SHOW by
 * itself, typing each question into the composer. A pointer on the stage or any key stops it for good.
 */
const useShow = ({
  stage,
  off,
  touched,
  type,
  send,
  setPlaying,
}: {
  stage: RefObject<HTMLElement | null>;
  off: boolean;
  touched: RefObject<boolean>;
  type: (text: string) => void;
  send: (text: string, id: ReplyId) => void;
  setPlaying: (on: boolean) => void;
}) => {
  const onType = useEffectEvent(type);
  const onSend = useEffectEvent(send);
  const onPlaying = useEffectEvent(setPlaying);
  useEffect(() => {
    const node = stage.current;
    if (!node || off) {
      return;
    }
    let seen = false;
    let running = false;
    /** The page left or the effect re-ran: the show stops without counting as a touch. */
    let gone = false;
    const halted = () => gone || touched.current;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const typeOut = async (text: string) => {
      for (let n = 1; n <= text.length && !halted(); n += 1) {
        onType(text.slice(0, n));
        // oxlint-disable-next-line no-await-in-loop -- typing is one letter after another
        await sleep(28 + Math.random() * 34);
      }
    };
    const play = async () => {
      running = true;
      onPlaying(true);
      for (const id of SHOW) {
        // oxlint-disable-next-line no-await-in-loop -- the steps of the show follow one another
        await typeOut(REPLIES[id].ask);
        // oxlint-disable-next-line no-await-in-loop -- a beat before sending, as a person would
        await sleep(380);
        if (halted()) {
          break;
        }
        onSend(REPLIES[id].ask, id);
        // oxlint-disable-next-line no-await-in-loop -- the answer plays before the next question
        await sleep(OPEN_MS + REPLIES[id].done + 1600);
      }
      if (halted()) {
        onType("");
      }
      running = false;
      onPlaying(false);
    };
    const arm = () => {
      clearTimeout(wait);
      if (seen && !running && !touched.current && !document.hidden) {
        wait = setTimeout(() => {
          if (!halted()) {
            play();
          }
        }, IDLE_MS);
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        seen = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.5);
        arm();
      },
      { threshold: [0, 0.5] }
    );
    observer.observe(node);
    const stop = () => {
      clearTimeout(wait);
      touched.current = true;
      onPlaying(false);
    };
    node.addEventListener("pointerdown", stop);
    window.addEventListener("keydown", stop);
    document.addEventListener("visibilitychange", arm);
    return () => {
      gone = true;
      observer.disconnect();
      clearTimeout(wait);
      node.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [stage, off, touched]);
};

/** What to offer under the last answer: its next steps, or — at the end of a thread — the scenes not yet seen. */
const offersFor = (turns: readonly Turn[], ready: number, playing: boolean) => {
  const last = turns.at(-1);
  if (!last || ready !== last.key || playing || last.id === "lead") {
    return [];
  }
  const { next } = REPLIES[last.id];
  if (next.length > 0) {
    return [...next];
  }
  const seen = new Set(turns.map((t) => t.id));
  return LIVE.suggestions
    .map((s): ReplyId => s.scene)
    .filter((id) => !seen.has(id))
    .slice(0, 2);
};

/** The conversation so far, and the next steps under its last answer. */
const Thread = ({
  turns,
  offers,
  last,
  onAsk,
  onEmail,
}: {
  turns: readonly Turn[];
  offers: readonly ReplyId[];
  /** The last turn, once its answer has played out. */
  last?: Turn;
  onAsk: (id: ReplyId) => void;
  onEmail: (email: string) => void;
}) => (
  <div className="mx-auto flex max-w-[640px] flex-col gap-5">
    {turns.map((turn) => (
      <div
        className="answer-in flex flex-col gap-4"
        data-turn={turn.key}
        key={turn.key}
      >
        {turn.id !== "guard" && <Asked text={turn.text} />}
        {turn.id === "lead" ? (
          <LeadReply onEmail={onEmail} />
        ) : (
          <ReplyBody id={turn.id} />
        )}
      </div>
    ))}
    {offers.length > 0 && (
      <ul aria-label="Что дальше" className="flex flex-wrap gap-2 pl-8">
        {offers.map((id, i) => (
          <li
            className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-none"
            key={id}
            style={chipDelay(i)}
          >
            <button
              className="bg-background text-muted-foreground hover:text-foreground hover:border-foreground/20 focus-visible:ring-ring/50 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-[color,border-color,transform] duration-150 ease-out outline-none focus-visible:ring-3 active:scale-[0.97]"
              onClick={() => onAsk(id)}
              type="button"
            >
              <CornerDownRight className="size-3.5" />
              {REPLIES[id].chip}
            </button>
          </li>
        ))}
      </ul>
    )}
    {/* A live region for the newest answer only, so a reader hears it once */}
    <p aria-live="polite" className="sr-only">
      {last ? REPLIES[last.id].chip : ""}
    </p>
  </div>
);

export const LiveHero = () => {
  const [mode, setMode] = useState<"chat" | "idle">("idle");
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  /** The window has opened: the conversation shows. */
  const [opened, setOpened] = useState(false);
  /** The last turn whose answer has played out: its next steps show under it. */
  const [ready, setReady] = useState(0);
  /** The chat is playing by itself. */
  const [playing, setPlaying] = useState(false);
  const [access, setAccess] = useState<string>();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const composer = useRef<HTMLFormElement>(null);
  const section = useRef<HTMLElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  /** A person has touched the screen: the show never starts, or stops. */
  const touched = useRef(false);
  /** Turn keys: one counter for the visit, so a key is never reused. */
  const counter = useRef(0);
  const reduce = useReducedMotion();
  const ghost = useGhost(
    LIVE.ghost,
    mode === "idle" && draft === "" && !playing
  );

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

  const last = turns.at(-1);
  /** What a typed question asks for: a next step on offer, else a scene, else the request for access. */
  const resolve = (text: string): ReplyId => {
    const offered = last ? REPLIES[last.id].next : [];
    const step = offered.find((id) => REPLIES[id].match?.test(text));
    return step ?? topicOf(text);
  };

  const ask = (question: string, id?: ReplyId, fresh = false) => {
    const text = question.trim();
    if (!text) {
      return;
    }
    const reply = id ?? resolve(text);
    const first = mode === "idle";
    counter.current += 1;
    const key = counter.current;
    if (fresh) {
      clear();
    }
    setMode("chat");
    setDraft("");
    setTurns((list) => [...(fresh ? [] : list), { id: reply, key, text }]);
    const start = first ? OPEN_MS : 80;
    if (first) {
      timers.current.push(setTimeout(() => setOpened(true), start));
    }
    const { done, toast: note } = REPLIES[reply];
    timers.current.push(
      setTimeout(() => {
        setReady(key);
        if (note) {
          toast.success(note.title, { description: note.description });
        }
      }, start + done)
    );
  };

  const reset = () => {
    clear();
    setMode("idle");
    setOpened(false);
    setTurns([]);
    setReady(0);
    setDraft("");
  };

  /** A person takes over: the show stops where it is and never comes back. */
  const takeOver = () => {
    touched.current = true;
    setPlaying(false);
  };

  // A new turn settles at the top of the thread, its answer growing under it — as the product's chat does.
  const lastKey = last?.key;
  useEffect(() => {
    const box = thread.current;
    if (!(box && opened && lastKey)) {
      return;
    }
    const turn = box.querySelector<HTMLElement>(`[data-turn="${lastKey}"]`);
    if (turn) {
      box.scrollTo({
        behavior: reduce ? "auto" : "smooth",
        top: Math.max(turn.offsetTop - 16, 0),
      });
    }
  }, [lastKey, opened, reduce]);

  // Left alone on screen, the chat plays a conversation by itself. Any touch stops it for good.
  useShow({
    off: reduce,
    send: (text, id) => ask(text, id),
    setPlaying,
    stage: section,
    touched,
    type: setDraft,
  });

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
      setOpened(false);
      setTurns([]);
      setReady(0);
      setDraft("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chat, timers]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft || (mode === "idle" ? ghost || (LIVE.ghost[0] ?? "") : ""));
  };

  const head = turns[0]?.id;
  const current = SCENES.find((s) => s.id === head);
  const offers = offersFor(turns, ready, playing);
  // A short word stays with the next one («С вами»), so the words that rise in one by one wrap as Russian type wants.
  const words = nbsp(HERO_TITLE).split(" ");

  return (
    <section
      className="relative isolate overflow-hidden pt-24 pb-10 sm:pt-28 lg:pb-16"
      id="top"
      ref={section}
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
                        head === s.scene
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60"
                      )}
                      key={s.scene}
                      onClick={() => {
                        takeOver();
                        if (head !== s.scene) {
                          ask(s.text, s.scene, true);
                        }
                      }}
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
                    {head === "lead"
                      ? "Пробный доступ"
                      : (current?.chat ?? LIVE.newChat)}
                  </p>
                  {playing && (
                    <button
                      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs outline-none focus-visible:ring-3 active:scale-[0.97]"
                      onClick={takeOver}
                      type="button"
                    >
                      <Pause className="size-3" />
                      Показ · остановить
                    </button>
                  )}
                  <button
                    className={cn(
                      "text-muted-foreground hover:text-foreground rounded-md px-2 py-1 text-xs lg:hidden",
                      !playing && "ml-auto"
                    )}
                    onClick={reset}
                    type="button"
                  >
                    {LIVE.newChat}
                  </button>
                </div>
                <div
                  className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain px-4 pt-5 pb-[calc(var(--ch)+28px)] sm:px-6"
                  ref={thread}
                >
                  {opened && (
                    <Thread
                      last={ready === last?.key ? last : undefined}
                      offers={offers}
                      onAsk={(id) => ask(REPLIES[id].ask, id)}
                      onEmail={setAccess}
                      turns={turns}
                    />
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
                      onClick={() => ask(s.text, s.scene)}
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
