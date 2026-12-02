"use client";

import { cn } from "@metobe/ui/lib/utils";
import {
  CalendarClock,
  Check,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { ISLAND } from "@/content/site";

// The black island over the first screen, after Apple's Dynamic Island and Emil Kowalski's web take on it: a pill that
// opens on a spring into what Metobe is doing — a reminder, the morning digest, a report — and closes again. While a
// visitor's question is answered, it shows the work and then the result. One shape, clipped (clip-path animates on
// the compositor), so nothing reflows; the faces cross-fade through 4px of blur. Decorative: hidden from screen
// readers, still while off screen or in a hidden tab, and still for anyone who asked for less motion.

export type IslandBusy = keyof typeof ISLAND.busy;

type Activity = (typeof ISLAND.activities)[number];

const OPEN_MS = 3400;
const CLOSED_MS = 1100;
const WORK_MS = 1500;
const DONE_MS = 2600;

const Face = ({ children, shown }: { children: ReactNode; shown: boolean }) => (
  <div className="island-face" data-shown={shown}>
    {children}
  </div>
);

/** The small thing at the right of an open island: a figure, a chart, a lock. */
const Accessory = ({ kind }: { kind: Activity["kind"] }) => {
  switch (kind) {
    case "report": {
      return (
        <svg aria-hidden className="h-6 w-14" fill="none" viewBox="0 0 56 24">
          <path
            className="island-line"
            d="M2 20 L12 16 L20 18 L30 10 L40 12 L54 3"
            stroke="#34d399"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      );
    }
    case "task": {
      return (
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white tabular-nums">
          09:00
        </span>
      );
    }
    case "memory": {
      return (
        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300">
          пт
        </span>
      );
    }
    default: {
      return <ShieldCheck className="size-5 text-emerald-400" />;
    }
  }
};

const ICON_TONE: Record<Activity["kind"], string> = {
  guard: "bg-emerald-500/15 text-emerald-400",
  memory: "bg-amber-400/15 text-amber-300",
  report: "bg-sky-400/15 text-sky-300",
  task: "bg-violet-400/15 text-violet-300",
};

const KindIcon = ({ kind }: { kind: Activity["kind"] }) => {
  if (kind === "memory") {
    return <span className="text-[11px] font-semibold">ОС</span>;
  }
  if (kind === "task") {
    return <CalendarClock className="size-4" />;
  }
  if (kind === "guard") {
    return <ShieldCheck className="size-4" />;
  }
  return <Sparkles className="size-4" />;
};

/** One open face: icon, two lines, accessory. */
const Row = ({
  icon,
  title,
  detail,
  accessory,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  accessory?: ReactNode;
}) => (
  <div className="flex w-full items-center gap-3 px-3">
    {icon}
    <div className="min-w-0 flex-1 leading-tight">
      <p className="truncate text-[13px] font-medium text-white">{title}</p>
      <p className="truncate text-xs text-white/55">{detail}</p>
    </div>
    {accessory}
  </div>
);

export const Island = ({
  busy,
  className,
}: {
  /** A question is being answered: show the work, then the result, then go back to the round. */
  busy?: { key: number; kind: IslandBusy };
  className?: string;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  // Where the answer to the latest question stands; a question the timers have not reached yet is "work".
  const [reached, setReached] = useState<{
    key: number;
    at: "done" | "over";
  }>();
  const [live, setLive] = useState(false);
  const [calm, setCalm] = useState(false);

  // Plays only while on screen, in a visible tab, for people who did not ask for less motion.
  useEffect(() => {
    const node = box.current;
    if (!node) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    const sync = () => {
      setCalm(query.matches);
      setLive(seen && !document.hidden && !query.matches);
    };
    const observer = new IntersectionObserver(([entry]) => {
      seen = Boolean(entry?.isIntersecting);
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    query.addEventListener("change", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      query.removeEventListener("change", sync);
    };
  }, []);

  let phase: "done" | "idle" | "work" = "idle";
  if (busy && reached?.key !== busy.key) {
    phase = "work";
  } else if (busy && reached?.at === "done") {
    phase = "done";
  }

  // The round: closed a moment, open on the next activity, closed again.
  useEffect(() => {
    if (!live || phase !== "idle") {
      return;
    }
    const timer = setTimeout(
      () => {
        if (open) {
          setOpen(false);
        } else {
          setIndex((i) => (i + 1) % ISLAND.activities.length);
          setOpen(true);
        }
      },
      open ? OPEN_MS : CLOSED_MS
    );
    return () => clearTimeout(timer);
  }, [live, open, phase]);

  // A question: the work at once, then the result, then back to the round.
  const busyKey = busy?.key;
  useEffect(() => {
    if (busyKey === undefined) {
      return;
    }
    const toDone = setTimeout(
      () => setReached({ at: "done", key: busyKey }),
      WORK_MS
    );
    const toOver = setTimeout(() => {
      setReached({ at: "over", key: busyKey });
      setOpen(false);
    }, WORK_MS + DONE_MS);
    return () => {
      clearTimeout(toDone);
      clearTimeout(toOver);
    };
  }, [busyKey]);

  // Less motion: the island stands open on its first activity. A question opens it whatever the round was doing.
  const shownOpen = calm || phase !== "idle" ? true : open;
  const activity = ISLAND.activities[calm ? 0 : index] ?? ISLAND.activities[0];
  const words = busy ? ISLAND.busy[busy.kind] : undefined;

  return (
    <div
      aria-hidden
      className={cn("island", className)}
      data-open={shownOpen}
      ref={box}
    >
      <div className="island-shape">
        {/* Closed: the mark and a small live wave */}
        <Face shown={!shownOpen}>
          <div className="mx-auto flex w-[172px] items-center justify-between px-3">
            <span className="bg-sidebar-primary inline-flex size-5 items-center justify-center rounded-md text-[10px] font-semibold text-white">
              M
            </span>
            <span className="flex h-3.5 items-center gap-[3px]">
              {[0, 1, 2, 3].map((i) => (
                <span
                  className="island-wave block h-3.5 w-[3px] rounded-full bg-emerald-400"
                  key={i}
                  style={{ "--i": i } as CSSProperties}
                />
              ))}
            </span>
          </div>
        </Face>

        {/* Open on an activity of the round */}
        {ISLAND.activities.map((a) => (
          <Face
            key={a.kind}
            shown={shownOpen && phase === "idle" && a.kind === activity.kind}
          >
            <Row
              accessory={<Accessory kind={a.kind} />}
              detail={a.detail}
              icon={
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-full",
                    ICON_TONE[a.kind]
                  )}
                >
                  <KindIcon kind={a.kind} />
                </span>
              }
              title={a.title}
            />
          </Face>
        ))}

        {/* Open on the visitor's question: the work, then the result */}
        <Face shown={shownOpen && phase === "work"}>
          <Row
            detail="Metobe работает"
            icon={
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                <LoaderCircle className="size-4 animate-spin" />
              </span>
            }
            title={words?.work ?? ""}
          />
        </Face>
        <Face shown={shownOpen && phase === "done"}>
          <Row
            detail="Готово"
            icon={
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <Check className="size-4" />
              </span>
            }
            title={words?.done ?? ""}
          />
        </Face>
      </div>
    </div>
  );
};
