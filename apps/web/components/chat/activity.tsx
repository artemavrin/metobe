"use client";

import type { ModelPayload, ModelToolView } from "@metobe/contracts/chat";
import type { ChatServer } from "@metobe/core/mcp";
import { cn } from "@metobe/ui/lib/utils";
import { GridLoader } from "gridora";
import {
  Ban,
  Brain,
  Check,
  ChevronRight,
  CircleX,
  Clock,
  FileText,
  Paperclip,
  Globe,
  Mail,
  MessageSquareText,
  Search,
  Sparkles,
  SquareTerminal,
  Wrench,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { LensMark, Seen, useLens } from "@/components/chat/model-lens";
import { useClock } from "@/components/chat/server-clock";
import { ThoughtWindow } from "@/components/chat/thought-window";
import { useWorkPhase } from "@/components/chat/work-phase";
import {
  activityRows,
  foldCount,
  isMailTool,
  opensByItself,
  outputText,
  readFailed,
  stateOf,
  summaryFacts,
  toolLook,
  toolOwner,
} from "@/lib/activity";
import type { ActivityRow } from "@/lib/activity";
import type { CodePart, ReadPart, ToolPart } from "@/lib/answer-work";
import {
  countHidden,
  inputText,
  splitLabels,
  toolTexts,
  toolViews,
} from "@/lib/model-view";

// The work of an answer as a ribbon (prototype P4 «Лента»): one line of status, and under it the steps — a line down
// the left, an icon by kind, the time on the right. The busy step shows what it does and the finished ones fold into
// a line each; a step that asks or failed stays open. When the work is over the whole ribbon folds into «Работал 14 с ·
// 7 шагов · 7 790 токенов» and unfolds again on a click. No frame, no fill: it lies on the page.

const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";
// A step arrives sliding up 4 px as it appears; under reduced motion only the fade stays.
const APPEAR = `animate-in fade-in slide-in-from-bottom-1 duration-200 ${EASE} motion-reduce:slide-in-from-bottom-0`;
const SURFACE = "bg-background";

/** A link's site as people read it: `nalog.gov.ru`, not the whole address. */
const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
};

const Loader = () => (
  <GridLoader cellSize={3} gap={1.5} respectReducedMotion variant="cacheWarm" />
);

/** Opens in place: rows of a grid, no height to measure. Opens a little slower than it closes. What is closed cannot be tabbed to. */
const Expand = ({ open, children }: { open: boolean; children: ReactNode }) => (
  <div
    className={cn(
      "grid transition-[grid-template-rows,opacity]",
      EASE,
      "motion-reduce:[transition-property:opacity]",
      open
        ? "grid-rows-[1fr] opacity-100 duration-200"
        : "grid-rows-[0fr] opacity-0 duration-150"
    )}
    inert={!open}
  >
    <div className="min-h-0 overflow-hidden">{children}</div>
  </div>
);

/** Opens by itself while the work goes on and folds a second after it ends; the reader's own toggle wins. */
const useAutoOpen = (working: boolean, keepOpen = false) => {
  // `keepOpen` — open from the start and not folded when the work ends (a run's steps in their own window).
  const [chosen, setChosen] = useState<boolean | undefined>(
    keepOpen ? true : undefined
  );
  const [lingering, setLingering] = useState(false);
  const [wasWorking, setWasWorking] = useState(working);
  if (wasWorking !== working) {
    setWasWorking(working);
    if (working) {
      setChosen(undefined);
    } else {
      setLingering(true);
    }
  }
  useEffect(() => {
    if (!lingering) {
      return;
    }
    const timer = setTimeout(() => setLingering(false), 1000);
    return () => clearTimeout(timer);
  }, [lingering]);
  return [chosen ?? (working || lingering), setChosen] as const;
};

const useSeconds = () => {
  const t = useTranslations("chat.activity");
  const f = useFormatter();
  return (ms: number) =>
    `${f.number(ms / 1000, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} ${t("sec")}`;
};

/**
 * Time that runs while a step is busy: from when the server says it began (plus what its finished calls took), by the
 * server's clock — so a page reloaded in the middle of it shows the time of one that never left. Without a start
 * from the server it counts from when it appeared here.
 */
// The counters of steps still going are off for now (the page felt jerky while they ticked): a step shows its time
// once it is done. Set to true to bring them back.
const LIVE_TIMERS = false;

const LiveTime = ({ since, base = 0 }: { since?: number; base?: number }) => {
  const seconds = useSeconds();
  const { client, server } = useClock(100);
  // Only the fallback: fixed when the step appears; nothing ever sets it again.
  // oxlint-disable-next-line react/hook-use-state
  const [appeared] = useState(client);
  const elapsed = since === undefined ? client - appeared : server - since;
  return <>{seconds(base + Math.max(0, elapsed))}</>;
};

const RowIcon = ({
  row,
  servers,
}: {
  row: ActivityRow;
  servers: ChatServer[];
}) => {
  const { step, state } = row;
  let inner: ReactNode;
  let tint = "text-muted-foreground";
  if (state === "running") {
    inner = <Loader />;
  } else if (state === "waiting") {
    inner = <Clock className="size-3.5" />;
    tint = "text-amber-600 dark:text-amber-400";
  } else if (state === "failed") {
    inner = <CircleX className="size-3.5" />;
    tint = "text-destructive";
  } else if (state === "denied") {
    inner = <Ban className="size-3.5" />;
  } else if (step.kind === "thought") {
    inner = <Brain className="size-3.5" />;
  } else if (step.kind === "note") {
    inner = <MessageSquareText className="size-3.5" />;
  } else if (step.kind === "search") {
    inner = <Search className="size-3.5" />;
  } else if (step.kind === "read") {
    inner = <Paperclip className="size-3.5" />;
  } else if (step.kind === "skill") {
    inner = <Sparkles className="size-3.5" />;
  } else if (step.kind === "code") {
    inner = <SquareTerminal className="size-3.5" />;
  } else if (step.kind === "web") {
    inner =
      step.part.type === "tool-web_fetch" ? (
        <FileText className="size-3.5" />
      ) : (
        <Globe className="size-3.5" />
      );
  } else {
    const [first] = step.calls;
    const { server } = first ? toolLook(first, servers) : { server: undefined };
    if (server) {
      inner = (
        <BrandLogo
          label={server.title}
          logo={server.logo ?? undefined}
          size={14}
        />
      );
    } else if (first && isMailTool(first.toolName)) {
      inner = <Mail className="size-3.5" />;
    } else if (first?.toolName === "save_skill") {
      inner = <Sparkles className="size-3.5" />;
    } else {
      inner = <Wrench className="size-3.5" />;
    }
  }
  // The icon changes with the state; the new one comes in from 90 %, so the change reads as «the step ended».
  return (
    <span
      className={cn(
        "pointer-events-none relative z-10 grid size-5 place-items-center transition-colors duration-200",
        tint,
        SURFACE
      )}
    >
      <span
        className={cn(
          "animate-in fade-in zoom-in-90 grid place-items-center duration-150",
          EASE,
          "motion-reduce:zoom-in-100"
        )}
        key={state}
      >
        {inner}
      </span>
    </span>
  );
};

type Say = ReturnType<typeof useSay>;

/** The memory's tools (core/memory-read, memory-remember): named in words, like the mail's. */
const MEMORY_TOOL_NAMES = [
  "search_memory",
  "memory_card",
  "list_commitments",
  "list_cards",
  "remember",
] as const;
const isMemoryTool = (
  name: string
): name is (typeof MEMORY_TOOL_NAMES)[number] =>
  (MEMORY_TOOL_NAMES as readonly string[]).includes(name);

/** The chat's own words for a step, gathered once. */
const useSay = () => ({
  activity: useTranslations("chat.activity"),
  chat: useTranslations("chat"),
  code: useTranslations("chat.code"),
  mail: useTranslations("mail.tools"),
  memory: useTranslations("memory.tools"),
  read: useTranslations("chat.read"),
  skill: useTranslations("chat.skills"),
  tools: useTranslations("chat.tools"),
  web: useTranslations("chat.web"),
});

const toolTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "tool" }> },
  servers: ChatServer[],
  say: Say
) => {
  const [first] = row.step.calls;
  if (!first) {
    return "";
  }
  let { label } = toolLook(first, servers);
  if (isMailTool(first.toolName)) {
    label = say.mail(first.toolName);
  } else if (first.toolName === "save_skill") {
    label = say.skill("save");
  } else if (isMemoryTool(first.toolName)) {
    label = say.memory(first.toolName);
  }
  const times = row.step.calls.length > 1 ? ` ×${row.step.calls.length}` : "";
  const { state } = row;
  const status =
    state === "waiting" || state === "failed" || state === "denied"
      ? ` · ${say.tools(state)}`
      : "";
  return `${label}${times}${status}`;
};

const searchTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "search" }> },
  say: Say
) => {
  const { part } = row.step;
  let head = say.tools("searching");
  if (part.state === "output-available") {
    head = say.tools("found", { count: part.output.tools.length });
  } else if (row.state === "failed") {
    head = `${say.tools("searching")} · ${say.tools("failed")}`;
  }
  const query = part.input?.query;
  return query ? `${head} · ${say.tools("query", { query })}` : head;
};

const webTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "web" }> },
  say: Say
) => {
  const { part } = row.step;
  if (part.type === "tool-web_fetch") {
    let head = say.web("reading");
    if (part.state === "output-available") {
      head = say.web("read");
    } else if (row.state === "failed") {
      head = say.web("readFailed");
    }
    const name =
      part.state === "output-available"
        ? part.output.title
        : siteOf(part.input?.url ?? "");
    return name ? `${head} · ${name}` : head;
  }
  let head = say.web("searching");
  if (part.state === "output-available") {
    head = say.web("found", { count: part.output.results.length });
  } else if (row.state === "failed") {
    head = `${say.web("searching")} · ${say.web("failed")}`;
  }
  const query = part.input?.query;
  return query ? `${head} · ${say.web("query", { query })}` : head;
};

/** «Прочитал файл · договор.docx · страница 2 из 5»: the name and the page are known once the file came back. */
const readTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "read" }> },
  say: Say
) => {
  const { part } = row.step;
  if (row.state === "failed") {
    return say.read("failed");
  }
  if (part.state !== "output-available" || "error" in part.output) {
    return say.read("reading");
  }
  const { name, page, pages } = part.output;
  const where = pages > 1 ? ` · ${say.read("page", { page, pages })}` : "";
  return `${say.read("done")} · ${name}${where}`;
};

const codeTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "code" }> },
  say: Say
) => {
  const { part } = row.step;
  const running = row.state === "running";
  const failed = row.state === "failed";
  if (part.type === "tool-use_file") {
    if (running) {
      return say.code("putting");
    }
    return say.code(failed ? "refused" : "put");
  }
  if (part.type === "tool-run_skill_files") {
    if (running) {
      return say.code("skilling");
    }
    return say.code(failed ? "notSkilled" : "skilled");
  }
  if (part.type === "tool-load_data") {
    if (running) {
      return say.code("loading");
    }
    return say.code(failed ? "notLoaded" : "loaded");
  }
  if (part.type === "tool-share_file") {
    return say.code(running ? "sharing" : "notShared");
  }
  if (running) {
    return say.code("running");
  }
  if (!failed) {
    return say.code("done");
  }
  // Not run at all (busy, lost) differs from code that ran and failed.
  return part.state === "output-available" && part.output.error
    ? say.code("refused")
    : say.code("failed");
};

/** The code and what it printed; a refusal in its words. */
export const CodeBlocks = ({ part }: { part: CodePart }) => {
  const t = useTranslations("chat.code");
  const out = part.state === "output-available" ? part.output : null;
  const field = (key: string) => {
    const value =
      out && key in out ? (out as Record<string, unknown>)[key] : undefined;
    return typeof value === "string" && value.trim() ? value.trim() : "";
  };
  // What the run printed; where a file went; a traceback and a refusal stand apart, in the error's color.
  const printed = [field("stdout"), field("path"), field("folder")]
    .filter(Boolean)
    .join("\n");
  const failed = [field("stderr"), field("error")].filter(Boolean).join("\n");
  const limit = out && "limit" in out ? out.limit : undefined;
  const said = [
    limit ? t(`limit.${limit}`) : "",
    field("truncated") ? t("truncated") : "",
  ].filter(Boolean);
  return (
    <div className="text-muted-foreground flex flex-col gap-2 text-xs">
      {part.type === "tool-run_code" && part.input?.code && (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{t("code")}</span>
          <pre className="bg-muted overflow-auto rounded-md p-2 font-mono whitespace-pre-wrap">
            {part.input.code.trim()}
          </pre>
        </div>
      )}
      {(printed || failed) && (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{t("output")}</span>
          <pre className="bg-muted overflow-auto rounded-md p-2 font-mono whitespace-pre-wrap">
            {printed}
            {printed && failed ? "\n" : ""}
            {failed && <span className="text-destructive">{failed}</span>}
          </pre>
        </div>
      )}
      {said.map((line) => (
        <span className="text-amber-600 dark:text-amber-400" key={line}>
          {line}
        </span>
      ))}
    </div>
  );
};

const skillTitle = (
  row: ActivityRow & { step: Extract<ActivityRow["step"], { kind: "skill" }> },
  say: Say
) => {
  const { part } = row.step;
  if (row.state === "failed") {
    return say.skill("failed");
  }
  const file = part.type === "tool-read_skill_file";
  if (part.state !== "output-available" || "error" in part.output) {
    return file ? say.skill("file") : say.skill("loading");
  }
  return file && "path" in part.output
    ? `${say.skill("file")} · ${part.output.path}`
    : `${say.skill("done")} · /${part.output.name}`;
};

/** The step's line: what it is and where it stands, as the chat already says it. */
const useTitle = (row: ActivityRow, servers: ChatServer[]) => {
  const say = useSay();
  const { step } = row;
  switch (step.kind) {
    case "thought": {
      return row.state === "running"
        ? say.chat("thinking")
        : say.activity("thought");
    }
    case "note": {
      return say.activity("note");
    }
    case "tool": {
      return toolTitle({ ...row, step }, servers, say);
    }
    case "search": {
      return searchTitle({ ...row, step }, say);
    }
    case "read": {
      return readTitle({ ...row, step }, say);
    }
    case "skill": {
      return skillTitle({ ...row, step }, say);
    }
    case "code": {
      return codeTitle({ ...row, step }, say);
    }
    default: {
      return webTitle({ ...row, step }, say);
    }
  }
};

/** What went in and what came back from one call of a tool, each in its own block. */
const CallBlocks = ({ call }: { call: ToolPart }) => {
  const tTools = useTranslations("chat.tools");
  return (
    <div className="text-muted-foreground flex flex-col gap-2 text-xs">
      {call.input !== undefined && (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{tTools("input")}</span>
          <pre className="bg-muted overflow-auto rounded-md p-2 whitespace-pre-wrap">
            {JSON.stringify(call.input, null, 2)}
          </pre>
        </div>
      )}
      {call.state === "output-available" && (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{tTools("output")}</span>
          <pre className="bg-muted overflow-auto rounded-md p-2 whitespace-pre-wrap">
            {outputText(call.output)}
          </pre>
        </div>
      )}
      {call.state === "output-error" && (
        <span className="text-destructive">{call.errorText}</span>
      )}
    </div>
  );
};

/** A call's small mark: the state it ended in. */
const CallMark = ({ call }: { call: ToolPart }) => {
  const state = stateOf([call]);
  if (state === "running") {
    return <Loader />;
  }
  if (state === "waiting") {
    return <Clock className="size-3.5 text-amber-600 dark:text-amber-400" />;
  }
  if (state === "failed") {
    return <CircleX className="text-destructive size-3.5" />;
  }
  return state === "denied" ? (
    <Ban className="size-3.5" />
  ) : (
    <Check className="size-3.5" />
  );
};

/**
 * Several calls of one tool in a row: numbers, one mark each, and ONE slot with the chosen call's input and result —
 * a fixed height, its content just changes. While the work goes on the newest call is shown and the slot follows it;
 * a click of the reader pins the choice. Six long calls are six small marks and one slot, not six windows opening
 * and closing one after another.
 */
const CallSlot = ({ calls }: { calls: ToolPart[] }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const last = calls.at(-1);
  const current = calls.find((c) => c.toolCallId === picked) ?? last;
  if (!(last && current)) {
    return null;
  }
  const running = stateOf([current]) === "running";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1">
        {calls.map((call, i) => {
          const on = call.toolCallId === current.toolCallId;
          return (
            <button
              aria-pressed={on}
              className={cn(
                "hover:bg-muted/70 flex h-6 items-center gap-1 rounded-md px-1.5 text-xs transition-colors duration-150",
                on && "bg-muted"
              )}
              key={call.toolCallId}
              onClick={() =>
                setPicked(
                  call.toolCallId === last.toolCallId ? null : call.toolCallId
                )
              }
              type="button"
            >
              <CallMark call={call} />
              <span className="text-muted-foreground tabular-nums">
                №{i + 1}
              </span>
            </button>
          );
        })}
      </div>
      <ThoughtWindow
        bounded
        following={running}
        key={current.toolCallId}
        maxHeightClass="h-28"
        startAtEnd={running}
      >
        <div className="pb-2">
          <CallBlocks call={current} />
        </div>
      </ThoughtWindow>
    </div>
  );
};

/** Why a file could not be read, in the chat's words; the known case — no «Vision» model — says where to set it up. */
const ReadFailure = ({ part }: { part: ReadPart }) => {
  const t = useTranslations("chat.read");
  const error =
    "error" in (part.output ?? {})
      ? (part.output as { error: string }).error
      : "";
  return (
    <p className="text-muted-foreground text-xs">
      {error.startsWith("No model is set up")
        ? t("noVision")
        : t("failedDetail")}
    </p>
  );
};

/** What the step holds: the words, the calls with what went in and came back, the tools found, the links. */
const RowDetail = ({
  row,
  servers,
}: {
  row: ActivityRow;
  servers: ChatServer[];
}) => {
  const { step } = row;
  let body: ReactNode = null;
  if (step.kind === "thought" || step.kind === "note") {
    body = (
      <p
        className={cn(
          "text-sm leading-relaxed whitespace-pre-wrap",
          step.kind === "thought"
            ? "text-muted-foreground italic"
            : "text-foreground/80"
        )}
      >
        {step.text}
      </p>
    );
  } else if (step.kind === "tool") {
    const [only] = step.calls;
    body =
      step.calls.length > 1 ? (
        <CallSlot calls={step.calls} />
      ) : (
        only && <CallBlocks call={only} />
      );
  } else if (step.kind === "search") {
    const found =
      step.part.state === "output-available" ? step.part.output.tools : [];
    body = (
      <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs">
        {found.map((tool) => {
          const { bare, server } = toolOwner(tool.name, servers);
          return (
            <li className="flex min-w-0 items-center gap-2" key={tool.name}>
              {server ? (
                <BrandLogo
                  label={server.title}
                  logo={server.logo ?? undefined}
                  size={14}
                />
              ) : (
                <Wrench className="size-3.5 shrink-0" />
              )}
              <span className="text-foreground shrink-0">
                {bare.replaceAll("_", " ")}
              </span>
              {tool.description && (
                <span className="truncate">
                  {tool.description.split("\n")[0]}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  } else if (step.kind === "read") {
    body = readFailed(step.part) ? <ReadFailure part={step.part} /> : null;
  } else if (step.kind === "code") {
    body = <CodeBlocks part={step.part} />;
  } else if (
    step.part.type === "tool-web_search" &&
    step.part.state === "output-available"
  ) {
    body = (
      <ul className="flex flex-col gap-1.5 text-xs">
        {step.part.output.results.map((result) => (
          <li className="flex min-w-0 items-baseline gap-2" key={result.url}>
            <a
              className="text-foreground truncate underline-offset-2 hover:underline"
              href={result.url}
              rel="noreferrer"
              target="_blank"
              title={result.snippet || result.title}
            >
              {result.title}
            </a>
            <span className="text-muted-foreground shrink-0">
              {siteOf(result.url)}
            </span>
          </li>
        ))}
      </ul>
    );
  } else if (
    step.part.type === "tool-web_fetch" &&
    step.part.state === "output-available"
  ) {
    body = (
      <a
        className="text-foreground text-xs underline-offset-2 hover:underline"
        href={step.part.output.url}
        rel="noreferrer"
        target="_blank"
      >
        {siteOf(step.part.output.url)}
      </a>
    );
  }
  if (!body) {
    return null;
  }
  // Every open step is a window a few lines high (six): what is longer scrolls, the edge fades, and a step that is
  // still going keeps its newest words in view. A group of calls has its own slot instead.
  const slot = step.kind === "tool" && step.calls.length > 1;
  const running = row.state === "running";
  return (
    <div className="pt-1 pb-2 pl-7">
      {slot ? (
        body
      ) : (
        <ThoughtWindow
          bounded
          following={running}
          maxHeightClass="max-h-36"
          startAtEnd={running}
        >
          {body}
        </ThoughtWindow>
      )}
    </div>
  );
};

/** The calls of a step: a tool step has several, any other one. */
const callIdsOf = (row: ActivityRow) => {
  const { step } = row;
  if (step.kind === "tool") {
    return step.calls.map((c) => c.toolCallId);
  }
  return step.kind === "thought" || step.kind === "note"
    ? []
    : [step.part.toolCallId];
};

/** One block of what the model saw: what it sent or got, its labels as chips. */
const SeenBlock = ({
  title,
  text,
  labels,
}: {
  title: string;
  text: string;
  labels: ModelPayload["labels"];
}) => (
  <div className="flex min-w-0 flex-col gap-1">
    <span className="font-medium">{title}</span>
    <pre className="bg-muted overflow-auto rounded-md p-2 whitespace-pre-wrap">
      <Seen pieces={splitLabels(text, labels)} />
    </pre>
  </div>
);

/** A step as the model saw it (PII-GUARD-PLAN З5): for each call, what it sent to the tool and what it got back. */
const SeenDetail = ({
  views,
  labels,
  swap,
}: {
  views: ModelToolView[];
  labels: ModelPayload["labels"];
  swap?: string;
}) => {
  const t = useTranslations("chat.lens");
  return (
    <div className="pt-1 pb-2 pl-7">
      <ThoughtWindow bounded following={false} maxHeightClass="max-h-72">
        <div
          className={cn(
            "text-muted-foreground flex flex-col gap-2 text-xs",
            swap
          )}
        >
          {views.map((v, i) => {
            const n = views.length > 1 ? `№${i + 1} · ` : "";
            return (
              <div className="flex flex-col gap-2" key={v.toolCallId}>
                {v.input !== undefined && (
                  <SeenBlock
                    labels={labels}
                    text={inputText(v.input)}
                    title={`${n}${t("sent")}`}
                  />
                )}
                {v.output !== undefined && (
                  <SeenBlock
                    labels={labels}
                    text={v.output}
                    title={`${n}${t("got")}`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </ThoughtWindow>
    </div>
  );
};

/** The shield of a step: off the hover it hides, like the row's own hover. */
const ROW_HOVER =
  "opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

/** A step as the model saw it (PII-GUARD-PLAN З5): its shield, and its calls in the model's version while pressed. */
const useStepLens = (
  row: ActivityRow,
  payload: ModelPayload | undefined,
  open: boolean,
  onToggle: () => void
) => {
  const t = useTranslations("chat.lens");
  const views = payload ? toolViews(payload, callIdsOf(row)) : [];
  const hidden = payload ? countHidden(toolTexts(views), payload.labels) : 0;
  const lens = useLens();
  const seen = lens.on && open && hidden > 0;
  return {
    detail: (normal: ReactNode) =>
      seen && payload ? (
        <SeenDetail labels={payload.labels} swap={lens.swap} views={views} />
      ) : (
        <div className={lens.swap} key={String(lens.on)}>
          {normal}
        </div>
      ),
    mark:
      hidden > 0 ? (
        <span className="relative z-10 flex">
          <LensMark
            compact
            count={hidden}
            hover={ROW_HOVER}
            label={t("tool")}
            on={seen}
            onToggle={() => {
              // From a folded step the shield opens it at once, as the model saw it.
              if (open) {
                lens.handleToggle();
              } else {
                onToggle();
                lens.set(true);
              }
            }}
          />
        </span>
      ) : null,
  };
};

const hasDetail = (row: ActivityRow) => {
  const { step } = row;
  if (step.kind === "thought" || step.kind === "note") {
    return step.text.length > 0;
  }
  if (step.kind === "tool") {
    return true;
  }
  if (step.kind === "search") {
    return (
      step.part.state === "output-available" &&
      step.part.output.tools.length > 0
    );
  }
  if (step.kind === "read") {
    return readFailed(step.part);
  }
  if (step.kind === "code") {
    return true;
  }
  if (step.part.type === "tool-web_search") {
    return (
      step.part.state === "output-available" &&
      step.part.output.results.length > 0
    );
  }
  return step.part.state === "output-available";
};

const Row = ({
  row,
  servers,
  open,
  onToggle,
  payload,
}: {
  row: ActivityRow;
  servers: ChatServer[];
  open: boolean;
  onToggle: () => void;
  /** What the model saw in this answer: the step's shield and its version of the calls. */
  payload?: ModelPayload;
}) => {
  const seconds = useSeconds();
  const title = useTitle(row, servers);
  const lens = useStepLens(row, payload, open, onToggle);
  const expandable = hasDetail(row) || lens.mark !== null;
  let time: ReactNode = null;
  if (row.state === "running") {
    time = LIVE_TIMERS ? (
      <LiveTime base={row.ms} since={row.startedAt} />
    ) : null;
  } else if (row.state !== "waiting" && row.ms !== undefined) {
    time = seconds(row.ms);
  }
  // The whole row opens the step; the shield is a button of its own above it.
  return (
    <div className={APPEAR}>
      <div
        className={cn(
          "group/row relative grid w-full items-center gap-2 rounded-md py-1 pr-1 text-sm transition-colors duration-150",
          lens.mark
            ? "grid-cols-[1.25rem_1fr_auto_auto_0.875rem]"
            : "grid-cols-[1.25rem_1fr_auto_0.875rem]",
          expandable && "hover:bg-muted/60"
        )}
      >
        <RowIcon row={row} servers={servers} />
        <button
          aria-expanded={expandable ? open : undefined}
          className={cn(
            "focus-visible:after:ring-ring/50 min-w-0 truncate text-left transition-colors duration-200 outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 disabled:cursor-default",
            row.state === "running" && "shimmer",
            row.state === "waiting" && "text-amber-700 dark:text-amber-300",
            row.state === "failed" && "text-destructive",
            (row.state === "done" || row.state === "denied") &&
              "text-muted-foreground"
          )}
          disabled={!expandable}
          onClick={onToggle}
          type="button"
        >
          {title}
        </button>
        {lens.mark}
        <span className="text-muted-foreground text-xs tabular-nums">
          {time}
        </span>
        {expandable ? (
          <ChevronRight
            className={cn(
              "text-muted-foreground size-3.5 transition-transform duration-200",
              EASE,
              open && "rotate-90"
            )}
          />
        ) : (
          <span />
        )}
      </div>
      <Expand open={expandable && open}>
        {lens.detail(<RowDetail row={row} servers={servers} />)}
      </Expand>
    </div>
  );
};

/** Between steps nothing runs while the work goes on: the wait gets a line of its own. */
const waitsBetweenSteps = (rows: ActivityRow[], working: boolean) =>
  working &&
  rows.length > 0 &&
  !rows.some((r) => r.state === "running" || r.state === "waiting");

/**
 * The wait between steps as a step of its own: the last step ended, the next has not begun, the work goes on. Says what
 * it waits for — the data protection masking the call, or the model — so the list never stands still.
 */
const PendingRow = ({
  rows,
  working,
}: {
  rows: ActivityRow[];
  working: boolean;
}) => {
  const say = useSay();
  const phase = useWorkPhase();
  if (!waitsBetweenSteps(rows, working)) {
    return null;
  }
  return (
    <div
      className={cn(
        "relative grid w-full grid-cols-[1.25rem_1fr_auto_0.875rem] items-center gap-2 rounded-md py-1 pr-1 text-sm",
        APPEAR
      )}
    >
      <span
        className={cn(
          "text-muted-foreground relative z-10 grid size-5 place-items-center",
          SURFACE
        )}
      >
        <Loader />
      </span>
      {/* The words change with the phase: the line fades in again, no movement. */}
      <span
        className={cn("animate-in fade-in min-w-0 truncate duration-150", EASE)}
        key={phase}
      >
        <span className="shimmer">
          {phase === "masking" ? say.activity("masking") : say.chat("thinking")}
        </span>
      </span>
      <span />
      <span />
    </div>
  );
};

const DOT = {
  asking: "bg-amber-500",
  done: "bg-emerald-500",
  working: "bg-blue-500",
} as const;

/**
 * The work before an answer: reasoning, tool calls and what the model said between them. Open while the model works,
 * folded a second after it ends into one line with what it did; the answer stands below.
 */
export const ActivityBlock = ({
  steps,
  working,
  metadata,
  servers,
  keepOpen = false,
  payload,
}: {
  /** What the model saw in this answer (PII-GUARD-PLAN З5): a shield on each step that had values hidden. */
  payload?: ModelPayload;
  steps: Parameters<typeof activityRows>[0];
  working: boolean;
  /** Open from the start, and left open when the work ends. */
  keepOpen?: boolean;
  /** What the server measured: the work's time and each call's time. */
  metadata?: {
    createdAt?: string;
    workMs?: number;
    stepMs?: Record<string, number>;
    stepStartedAt?: Record<string, number>;
  };
  servers: ChatServer[];
}) => {
  const t = useTranslations("chat.activity");
  const seconds = useSeconds();
  const rows = activityRows(steps, working, {
    stepMs: metadata?.stepMs,
    stepStartedAt: metadata?.stepStartedAt,
  });
  const asking = rows.some((r) => r.state === "waiting");
  const [open, setOpen] = useAutoOpen(working, keepOpen);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [unfolded, setUnfolded] = useState(false);
  const fold = unfolded ? 0 : foldCount(rows);
  const hidden = new Set(rows.slice(0, fold).map((r) => r.key));
  const folded = rows.slice(0, fold);
  // Their time — only when the server measured some of it; a sum of nothing is not «0,0 с».
  const timed = folded.filter((r) => r.ms !== undefined);
  const foldedMs =
    timed.length === 0 ? null : timed.reduce((sum, r) => sum + (r.ms ?? 0), 0);
  const facts = summaryFacts(rows, metadata?.workMs);
  let phase: keyof typeof DOT = "done";
  if (asking) {
    phase = "asking";
  } else if (working) {
    phase = "working";
  }
  const startedAt = metadata?.createdAt
    ? Date.parse(metadata.createdAt)
    : undefined;
  const summary = [
    facts.seconds === null
      ? t("done")
      : t("doneIn", { seconds: facts.seconds }),
    t("steps", { count: facts.steps }),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section
      className="flex w-full flex-col"
      role={working ? "status" : undefined}
    >
      <button
        aria-expanded={open}
        className="flex w-full items-center gap-2 py-1 text-left text-sm"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <span
          className={cn(
            "size-2 shrink-0 rounded-full transition-colors duration-200",
            DOT[phase]
          )}
        />
        {/* The status changed («Работает» → «Ждёт разрешения» → the summary): the line fades in again, no movement. */}
        <span
          className={cn(
            "animate-in fade-in flex min-w-0 items-center gap-2 duration-150",
            EASE
          )}
          key={phase}
        >
          {phase === "done" ? (
            <span className="text-muted-foreground min-w-0 truncate">
              {summary}
            </span>
          ) : (
            <>
              <span className="font-medium">
                {phase === "asking" ? t("asking") : t("working")}
              </span>
              {phase === "working" && LIVE_TIMERS && (
                <span className="text-muted-foreground text-xs tabular-nums">
                  <LiveTime since={startedAt} />
                </span>
              )}
            </>
          )}
        </span>
        <ChevronRight
          className={cn(
            "text-muted-foreground ml-auto size-4 shrink-0 transition-transform duration-200",
            EASE,
            open && "rotate-90"
          )}
        />
      </button>
      <Expand open={open}>
        <div className="pb-2">
          <div className="before:bg-border relative before:absolute before:top-3 before:bottom-3 before:left-[9px] before:w-px">
            {fold > 0 && (
              <button
                className={cn(
                  "text-muted-foreground hover:bg-muted/60 relative grid w-full grid-cols-[1.25rem_1fr_auto_0.875rem] items-center gap-2 rounded-md py-1 pr-1 text-left text-sm transition-colors duration-150",
                  APPEAR
                )}
                onClick={() => setUnfolded(true)}
                type="button"
              >
                <span
                  className={cn(
                    "relative z-10 grid size-5 place-items-center",
                    SURFACE
                  )}
                >
                  <ChevronRight className="size-3.5 rotate-90" />
                </span>
                <span>
                  {t("more", {
                    count: folded.reduce((sum, r) => sum + r.count, 0),
                  })}
                </span>
                <span className="text-xs tabular-nums">
                  {foldedMs === null ? null : seconds(foldedMs)}
                </span>
                <span />
              </button>
            )}
            {rows.map((row) => (
              // Folded rows stay in place, closed: they leave smoothly instead of dropping out and pulling all below up.
              <Expand key={row.key} open={!hidden.has(row.key)}>
                <Row
                  onToggle={() =>
                    setToggled((prev) => ({
                      ...prev,
                      [row.key]: !(prev[row.key] ?? opensByItself(row)),
                    }))
                  }
                  open={toggled[row.key] ?? opensByItself(row)}
                  payload={payload}
                  row={row}
                  servers={servers}
                />
              </Expand>
            ))}
            <PendingRow rows={rows} working={working} />
          </div>
        </div>
      </Expand>
    </section>
  );
};
