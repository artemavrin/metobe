"use client";

import type { ChatMessage, ModelPayload } from "@metobe/contracts/chat";
import { fileIdOf } from "@metobe/contracts/files";
import type { ModelLabel } from "@metobe/core/chat";
import type { ChatServer } from "@metobe/core/mcp";
import { splitSkills } from "@metobe/core/skill-mentions";
import { Bubble, BubbleContent } from "@metobe/ui/components/bubble";
import { Button } from "@metobe/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@metobe/ui/components/collapsible";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@metobe/ui/components/dialog";
import { Kbd } from "@metobe/ui/components/kbd";
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@metobe/ui/components/marker";
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@metobe/ui/components/message";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@metobe/ui/components/popover";
import { Textarea } from "@metobe/ui/components/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@metobe/ui/components/tooltip";
import { cn } from "@metobe/ui/lib/utils";
import { code } from "@streamdown/code";
import type { FileUIPart } from "ai";
import { GridLoader } from "gridora";
import {
  Brain,
  Check,
  BookUser,
  ChevronRight,
  Copy,
  Pencil,
  ThumbsDown,
  ThumbsUp,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Fragment, useContext, useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";
import type { Components } from "streamdown";

import { ActivityBlock } from "@/components/chat/activity";
import { AnswerChart } from "@/components/chat/answer-chart";
import { AnswerCard, AnswerPromises } from "@/components/chat/answer-memory";
import { AnswerMetrics } from "@/components/chat/answer-metrics";
import { AnswerTable } from "@/components/chat/answer-table";
import { ApprovalCard } from "@/components/chat/approval-card";
import { AskedAnswer } from "@/components/chat/ask-user";
import {
  ComposerShelf,
  FileChip,
  FileSinkContext,
  Shelf,
  kindOfMedia,
  useAttachments,
} from "@/components/chat/attachments";
import { CardPeek } from "@/components/chat/card-peek";
import { ConnectRequest } from "@/components/chat/connect-request";
import { useFilePanel, useRegisterFile } from "@/components/chat/file-panel";
import {
  FileViewer,
  MadeFileCard,
  viewable,
} from "@/components/chat/file-viewer";
import type { ViewedFile } from "@/components/chat/file-viewer";
import {
  LensMark,
  ModelPayloadsContext,
  Seen,
  SeenMarkdown,
  useLens,
} from "@/components/chat/model-lens";
import { SecretNote } from "@/components/chat/secret-note";
import { ThoughtWindow } from "@/components/chat/thought-window";
import { TokenBadge } from "@/components/chat/token-editor";
import { WebSources } from "@/components/chat/web-step";
import { TaskDraftCard } from "@/components/tasks/task-draft-card";
import { isMailTool, toolLook } from "@/lib/activity";
import { answerWork } from "@/lib/answer-work";
import type {
  AnswerBlock,
  MadePart,
  ToolPart,
  WorkStep,
} from "@/lib/answer-work";
import { splitMentions } from "@/lib/mentions";
import {
  answerTexts,
  countHidden,
  hiddenKeys,
  shownKeys,
  splitLabels,
  splitMemory,
} from "@/lib/model-view";
import { looksLikeSecret } from "@/lib/secret-hint";
import { widgetTexts } from "@/lib/widget-lens";

import "gridora/styles.css";
import "streamdown/styles.css";

const NO_SERVERS: ChatServer[] = [];

const textOf = (message?: ChatMessage) =>
  message?.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("") ??
  "";

/**
 * The footer under a message, shown while the pointer is on it (always on touch screens, and while a button in it
 * has the focus): when it was written and what can be done with it. Its room is kept, so showing it moves nothing.
 */
const TOOLBAR_ROW = "h-6 gap-0.5 px-0";
const SHOWN =
  "opacity-0 transition-opacity duration-150 group-hover/message:opacity-100 focus-within:opacity-100 has-data-[popup-open]:opacity-100 [@media(hover:none)]:opacity-100";
const TOOLBAR = `${TOOLBAR_ROW} ${SHOWN}`;
/** The actions of a footer that has a shield: they hide off the hover, the pressed shield stays. */
const ACTIONS = cn("flex items-center gap-0.5", SHOWN);

/** The thread's hints: the sidebar's surface, no arrow — like the model peek. */
const Tip = ({ children }: { children: React.ReactNode }) => (
  <TooltipContent
    arrow={false}
    className="bg-sidebar text-foreground ring-foreground/10 shadow-md ring-1"
    sideOffset={6}
  >
    {children}
  </TooltipContent>
);

const Action = ({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  /** A toggle (a vote): on stays drawn in the text's colour. */
  pressed?: boolean;
  children: React.ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger
      delay={500}
      render={
        <Button
          aria-label={label}
          aria-pressed={pressed}
          className={cn(
            "text-muted-foreground hover:text-foreground [&_svg]:size-3.5",
            pressed && "text-foreground"
          )}
          onClick={onClick}
          size="icon-xs"
          variant="ghost"
        />
      }
    >
      {children}
    </TooltipTrigger>
    <Tip>{label}</Tip>
  </Tooltip>
);

/** Copies the text; the icon turns into a check for a moment to say it did. */
const CopyAction = ({ text }: { text: string }) => {
  const t = useTranslations("chat");
  const [done, setDone] = useState(false);
  const timer = useRef<{ id?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => () => clearTimeout(timer.current.id), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error("chat: could not copy", error);
      return;
    }
    setDone(true);
    clearTimeout(timer.current.id);
    timer.current.id = setTimeout(() => setDone(false), 1500);
  };
  return (
    <Action label={done ? t("copied") : t("copy")} onClick={copy}>
      <span
        className="animate-in fade-in zoom-in-75 motion-reduce:zoom-in-100 duration-150"
        key={String(done)}
      >
        {done ? <Check /> : <Copy />}
      </span>
    </Action>
  );
};

/** «5 минут назад», «только что» under a minute; the exact date and time on hover. */
const When = ({ at }: { at?: string }) => {
  const t = useTranslations("chat");
  const format = useFormatter();
  const now = useNow({ updateInterval: 30_000 });
  if (!at) {
    return null;
  }
  const date = new Date(at);
  return (
    <Tooltip>
      <TooltipTrigger
        delay={500}
        render={<time dateTime={at} suppressHydrationWarning />}
      >
        {now.getTime() - date.getTime() < 60_000
          ? t("justNow")
          : format.relativeTime(date, now)}
      </TooltipTrigger>
      <Tip>
        {format.dateTime(date, { dateStyle: "long", timeStyle: "short" })}
      </Tip>
    </Tooltip>
  );
};

/**
 * The user's message edited in place: the bubble itself becomes the field, with the composer's own «+» at its left
 * (it opens the file picker at once; a file dropped on the screen or pasted joins too). Its files stand above as
 * chips, each comes off with ×. Enter sends it anew and asks for a new answer (what followed it goes), Esc leaves it
 * as it was.
 */
const EditMessage = ({
  initial,
  files,
  onCancel,
  onSend,
}: {
  initial: string;
  files: FileUIPart[];
  onCancel: () => void;
  onSend: (text: string, files: FileUIPart[]) => void;
}) => {
  const t = useTranslations("chat");
  const [text, setText] = useState(initial);
  const attachments = useAttachments(files);
  const picker = useRef<HTMLInputElement>(null);
  const sink = useContext(FileSinkContext);
  const { add } = attachments;
  // While the edit is open, a file dropped anywhere on the screen lands here, not in the composer.
  useEffect(() => {
    sink.set(add);
    return () => sink.set(null);
  }, [sink, add]);
  const empty = !text.trim() && attachments.parts.length === 0;
  const blocked = empty || attachments.uploading > 0;
  const submit = () => {
    if (blocked) {
      return;
    }
    // Sent even unchanged: sending from an edit always asks for a new answer.
    onSend(text.trim(), attachments.parts);
  };
  const cancel = () => {
    attachments.release();
    onCancel();
  };
  return (
    <form
      className="animate-in fade-in zoom-in-[0.99] flex w-full max-w-[85%] flex-col items-end gap-1.5 self-end duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-none"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="w-full">
        <ComposerShelf attachments={attachments} wrap />
      </div>
      <div className="bg-muted ring-foreground/20 focus-within:ring-foreground/35 flex w-full items-end gap-0.5 rounded-2xl rounded-br-md py-0.5 pr-4 pl-1 ring-2 [transition:box-shadow_150ms_ease] ring-inset">
        <button
          aria-label={t("files.attach")}
          className="text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-full [transition:scale_160ms_cubic-bezier(0.23,1,0.32,1),background-color_150ms_ease,color_150ms_ease] active:scale-[0.97] motion-reduce:active:scale-100"
          onClick={() => picker.current?.click()}
          title={t("files.attach")}
          type="button"
        >
          <Plus className="size-[18px]" />
        </button>
        <input
          className="hidden"
          multiple
          onChange={(e) => {
            attachments.add([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
          ref={picker}
          tabIndex={-1}
          type="file"
        />
        <Textarea
          aria-label={t("edit")}
          autoFocus
          className="max-h-80 min-h-9 resize-none rounded-none border-0 bg-transparent px-1.5 py-1.5 leading-6 shadow-none focus-visible:ring-0 dark:bg-transparent"
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => {
            const end = e.currentTarget.value.length;
            e.currentTarget.setSelectionRange(end, end);
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          }}
          onPaste={(e) => {
            const pasted = [...e.clipboardData.files];
            if (pasted.length > 0) {
              e.preventDefault();
              attachments.add(pasted);
            }
          }}
          value={text}
        />
      </div>
      <div className="text-muted-foreground flex min-h-7 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs">
        {looksLikeSecret(text) && <SecretNote />}
        <button
          className="hover:text-foreground inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 [transition:color_150ms_ease]"
          onClick={cancel}
          type="button"
        >
          {t("cancel")} <Kbd>Esc</Kbd>
        </button>
        <Button
          className="h-7 rounded-full px-3 text-xs"
          disabled={blocked}
          size="sm"
          type="submit"
        >
          {t("send")}
          <Kbd className="bg-primary-foreground/15 text-primary-foreground">
            ⏎
          </Kbd>
        </Button>
      </div>
    </form>
  );
};

const NO_MENTIONS: { title: string; logo: string | null }[] = [];

const NO_SKILL_NAMES: string[] = [];

/**
 * A question's text with `@Name` of a known server and `/name` of a known skill drawn as their badges, the rest as
 * it was typed.
 */
const Mentioned = ({
  text,
  mentions,
  skills,
}: {
  text: string;
  mentions: {
    title: string;
    logo: string | null;
    card?: boolean;
    id?: string;
  }[];
  skills: string[];
}) =>
  // Read the way the chat reads them: what shows as a badge is what gives the model its tools and skills.
  splitSkills(text, skills).flatMap((part, i) => {
    if (typeof part !== "string") {
      return [
        // oxlint-disable-next-line react/no-array-index-key -- pieces of one fixed text, in order
        <TokenBadge key={`s${i}`} kind="skill" label={part.skill} />,
      ];
    }
    return splitMentions(part, mentions).map((piece, j) => {
      if (typeof piece === "string") {
        return piece;
      }
      const badge = (
        <TokenBadge
          kind={piece.card ? "card" : undefined}
          label={piece.title}
          logo={piece.logo ?? undefined}
        />
      );
      // oxlint-disable-next-line react/no-array-index-key -- pieces of one fixed text, in order
      const key = `m${i}:${j}`;
      return piece.card && piece.id ? (
        <CardPeek id={piece.id} key={key}>
          {badge}
        </CardPeek>
      ) : (
        <Fragment key={key}>{badge}</Fragment>
      );
    });
  });

/**
 * A file the sandbox handed over (D47): its card in the answer. It opens in the chat's file panel, or in the file
 * window where there is no panel (P33, P34).
 */
const MadeFile = ({ part }: { part: MadePart }) => {
  const [open, setOpen] = useState(false);
  const panel = useFilePanel();
  const file =
    part.state === "output-available" && "id" in part.output
      ? part.output
      : null;
  useRegisterFile(file && viewable(file) ? file : null);
  if (!file) {
    return null;
  }
  return (
    <>
      <MadeFileCard
        active={panel?.current === file.id}
        file={file}
        onOpen={() => (panel ? panel.open(file) : setOpen(true))}
      />
      {!panel && (
        <FileViewer file={open ? file : null} onClose={() => setOpen(false)} />
      )}
    </>
  );
};

/** The user's message: a bubble on the right that rises in when it goes; its time, copy and edit under it. */
/**
 * A question's files above its words — the composer's chips, without ×: a picture opens large here, anything else
 * in a new tab (a PDF reads there, other files download).
 */
const SentFiles = ({ message }: { message: ChatMessage }) => {
  const t = useTranslations("chat.files");
  const [viewing, setViewing] = useState<{ url: string; name: string } | null>(
    null
  );
  const [shown, setShown] = useState<ViewedFile | null>(null);
  const panel = useFilePanel();
  const list = message.parts.filter((p) => p.type === "file");
  if (list.length === 0) {
    return null;
  }
  return (
    <>
      <Shelf scroll={false}>
        {list.map((p) => {
          const name = p.filename ?? t("unnamed");
          const image = p.mediaType.startsWith("image/");
          return (
            <FileChip
              file={{
                key: p.url,
                kind: kindOfMedia(p.mediaType),
                name,
                preview: image ? p.url : undefined,
                progress: 1,
                status: "done",
              }}
              key={p.url}
              onOpen={() => {
                const id = fileIdOf(p.url);
                const file: ViewedFile | null = id
                  ? {
                      id,
                      kind: kindOfMedia(p.mediaType),
                      mediaType: p.mediaType,
                      name,
                    }
                  : null;
                if (file && viewable(file) && panel) {
                  panel.open(file);
                } else if (image) {
                  setViewing({ name, url: p.url });
                } else if (file && viewable(file)) {
                  setShown(file);
                } else {
                  window.open(p.url, "_blank", "noopener");
                }
              }}
            />
          );
        })}
      </Shelf>
      <Dialog
        onOpenChange={(open) => !open && setViewing(null)}
        open={viewing !== null}
      >
        <DialogContent className="max-w-3xl p-2 sm:max-w-3xl">
          <DialogTitle className="sr-only">{viewing?.name}</DialogTitle>
          {viewing && (
            // oxlint-disable-next-line nextjs/no-img-element -- the user's own file, shown as it is
            <img
              alt={viewing.name}
              className="max-h-[80vh] w-full rounded-lg object-contain"
              src={viewing.url}
            />
          )}
        </DialogContent>
      </Dialog>
      <FileViewer file={shown} onClose={() => setShown(null)} />
    </>
  );
};

/**
 * What the app added from memory in front of the message, as the model got it: a button in the message's row, the
 * memory over the thread in a popover — opening it changes no height (the chat sits on its bottom).
 */
const MemorySent = ({
  memory,
  labels,
}: {
  /** Nothing while the lens is off or the message went without memory. */
  memory: string | null;
  labels: ModelPayload["labels"] | undefined;
}) => {
  const tLens = useTranslations("chat.lens");
  if (!(memory && labels)) {
    return null;
  }
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            className="text-muted-foreground hover:text-foreground data-[popup-open]:text-foreground data-[popup-open]:bg-muted h-6 gap-1 px-1.5 text-xs font-medium [&_svg]:size-3.5"
            size="xs"
            variant="ghost"
          />
        }
      >
        <BookUser />
        {tLens("memory")}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[min(24rem,60dvh)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto p-3.5"
        side="top"
      >
        <p className="text-muted-foreground text-xs leading-5 whitespace-pre-wrap">
          <Seen pieces={splitLabels(memory, labels)} />
        </p>
      </PopoverContent>
    </Popover>
  );
};

export const UserMessage = ({
  message,
  onEdit,
  editing = false,
  onEditing,
  mentions = NO_MENTIONS,
  skills = NO_SKILL_NAMES,
}: {
  message: ChatMessage;
  /** Skills whose `/name` in the text is drawn as a badge. */
  skills?: string[];
  /** Open in place as a field (the chat screen holds it: ↑ in an empty composer opens the last question). */
  editing?: boolean;
  onEditing?: (open: boolean) => void;
  /** Absent while an answer is on its way: a message is edited between answers. */
  onEdit?: (text: string, files: FileUIPart[]) => void;
  /** Servers whose `@Name` in the text is drawn as a badge. */
  mentions?: { title: string; logo: string | null }[];
}) => {
  const t = useTranslations("chat");
  const tLens = useTranslations("chat.lens");
  const text = textOf(message);
  // What the model got instead (PII-GUARD-PLAN З5): a shield when the message had values hidden.
  const payload = useContext(ModelPayloadsContext)[message.id];
  // What the app put in front from memory goes with the message, but it is not the person's words: it is shown apart,
  // and the shield counts only what was hidden in the message itself.
  const { memory, own: seen } = splitMemory(payload?.text ?? "");
  const hidden = payload ? countHidden([seen], payload.labels) : 0;
  const lens = useLens();
  const actions = (
    <>
      <span className="px-1">
        <When at={message.metadata?.createdAt} />
      </span>
      <CopyAction text={text} />
      {onEdit && onEditing && (
        <Action label={t("edit")} onClick={() => onEditing(true)}>
          <Pencil />
        </Action>
      )}
    </>
  );
  return (
    <Message
      align="end"
      className="animate-in fade-in slide-in-from-bottom-1 motion-reduce:slide-in-from-bottom-0 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
    >
      <MessageContent className="gap-1">
        {editing && onEdit ? (
          <EditMessage
            files={message.parts.filter(
              (p): p is FileUIPart => p.type === "file"
            )}
            initial={text}
            onCancel={() => onEditing?.(false)}
            onSend={(next, kept) => {
              onEditing?.(false);
              onEdit(next, kept);
            }}
          />
        ) : (
          <>
            <SentFiles message={message} />
            {text && (
              <Bubble align="end" variant="muted">
                <BubbleContent className="rounded-2xl rounded-br-md px-4 py-2.5 whitespace-pre-wrap">
                  {/* The same bubble, its text swapped in place: as the model got it, or as it was written. */}
                  <span className={lens.swap} key={String(lens.on)}>
                    {lens.on && payload ? (
                      <Seen pieces={splitLabels(seen, payload.labels)} />
                    ) : (
                      <Mentioned
                        mentions={[
                          ...mentions,
                          ...(message.metadata?.cards ?? []).map((c) => ({
                            card: true,
                            id: c.id,
                            logo: null,
                            title: c.name,
                          })),
                        ]}
                        skills={skills}
                        text={text}
                      />
                    )}
                  </span>
                </BubbleContent>
              </Bubble>
            )}
            {hidden > 0 ? (
              <MessageFooter className={TOOLBAR_ROW}>
                <span className={ACTIONS}>{actions}</span>
                {/* In the row the message already has: the chat sits on the bottom, a new line would move all of it. */}
                <MemorySent
                  labels={payload?.labels}
                  memory={lens.on ? memory : null}
                />
                {/* At the message's edge: its words grow into the row, the shield under the pointer stays put. */}
                <LensMark
                  count={hidden}
                  label={tLens("asked")}
                  on={lens.on}
                  onToggle={lens.handleToggle}
                />
              </MessageFooter>
            ) : (
              <MessageFooter className={TOOLBAR}>{actions}</MessageFooter>
            )}
          </>
        )}
      </MessageContent>
    </Message>
  );
};

/**
 * What an answer is doing before its words: one status line from the moment the question goes until the first word
 * — the same element through the wait and the reasoning, so nothing blinks or jumps between them. It fades in a
 * beat late, so a fast answer never flashes it. It says only what is true: «Готовит ответ…» while nothing has come,
 * «Думает…» once reasoning really streams (a model may not reason, or have it off), a dot grid (gridora) beside
 * either. Like AI Elements' Reasoning, the fold opens by itself while the model thinks — the thoughts stream into a
 * window a few lines high — and closes a second after the words start; the reader's own toggle wins. Once done, the grid gives its place to
 * a still brain and the line says «Размышления · N с» (the server's measure) — or goes when there was none.
 */
const Activity = ({
  reasoning,
  working,
  reasoningMs,
}: {
  reasoning: string;
  working: boolean;
  reasoningMs?: number;
}) => {
  const t = useTranslations("chat");
  const thinking = working && reasoning.length > 0;
  const [chosen, setChosen] = useState<boolean>();
  const [lingering, setLingering] = useState(false);
  const [wasThinking, setWasThinking] = useState(thinking);
  if (wasThinking !== thinking) {
    setWasThinking(thinking);
    if (thinking) {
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
  if (!working && !reasoning) {
    return null;
  }
  const open = Boolean(reasoning) && (chosen ?? (thinking || lingering));
  let label = t("reasoning");
  if (working) {
    label = t(reasoning ? "thinking" : "preparing");
  } else if (reasoningMs !== undefined) {
    label = t("reasoningFor", {
      seconds: Math.max(1, Math.round(reasoningMs / 1000)),
    });
  }
  return (
    <Collapsible
      className={cn(
        "flex flex-col items-start",
        working &&
          "animate-in fade-in fill-mode-backwards delay-150 duration-300"
      )}
      onOpenChange={setChosen}
      open={open}
      role={working ? "status" : undefined}
    >
      <Marker
        className="enabled:hover:text-foreground w-fit gap-2 transition-colors duration-150 disabled:cursor-default"
        render={<CollapsibleTrigger disabled={!reasoning} />}
      >
        {/* One cell for both, so the text never moves: the grid while it works, the brain once it has thought */}
        <MarkerIcon className="grid size-3.5 place-items-center *:col-start-1 *:row-start-1">
          {working && (
            <GridLoader
              cellSize={3}
              gap={1.5}
              respectReducedMotion
              variant="cacheWarm"
            />
          )}
          <Brain
            className={cn(
              "size-3.5 transition-opacity duration-200",
              working && "opacity-0"
            )}
          />
        </MarkerIcon>
        <MarkerContent className={cn(working && "shimmer")}>
          {label}
        </MarkerContent>
        {/* Always there, so the line does not shift when reasoning arrives — it only fades in */}
        <MarkerIcon
          className={cn(
            "-ml-1 transition-opacity duration-200",
            !reasoning && "opacity-0"
          )}
        >
          <ChevronRight
            className={cn(
              "size-3.5 transition-[rotate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
              open && "rotate-90"
            )}
          />
        </MarkerIcon>
      </Marker>
      {/* Height from base-ui's measure; opens and closes on a strong ease-out, no motion when reduced */}
      <CollapsibleContent className="h-(--collapsible-panel-height) w-full overflow-hidden transition-[height,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
        <ThoughtWindow
          className="text-muted-foreground border-border mt-2 border-l pl-3 text-sm leading-relaxed"
          following={thinking}
        >
          <Streamdown isAnimating={thinking}>{reasoning}</Streamdown>
        </ThoughtWindow>
      </CollapsibleContent>
    </Collapsible>
  );
};

/**
 * Where the model changes in the thread: a thin line with the new model's name before the question it answered.
 * Drawn from the answers' own metadata — never a message, so the model's history and its cache stay as they were.
 */
export const ModelSwitch = ({ label }: { label?: ModelLabel }) => {
  const t = useTranslations("chat");
  if (!label) {
    return null;
  }
  return (
    <Marker className="text-xs" variant="separator">
      <MarkerContent>{t("modelSwitch", { model: label.title })}</MarkerContent>
    </Marker>
  );
};

/** A cell that is a figure: «604 458 988,60 ₽», «270,6 млн ₽», «12,5 %», «−3», with at most two short units after it. */
const NUMERIC_CELL =
  /^[+\-−–(]?\p{Sc}?\d[\d\s.,\u00A0\u202F]*(?:\s?(?:%|[\p{L}.]{1,6}|\p{Sc})){0,2}\)?$/u;

/**
 * A markdown table's cells: a figure is kept on one line with digits of one width, so a sum does not break in the
 * middle of its figures; words wrap as before. Alignment stays the table's own: the header and the cells agree.
 */
const MARKDOWN_PARTS: Components = {
  td: ({ children, className, ...props }) => {
    // `node` (the parser's tree) is not an attribute of the cell.
    const { node: _node, ...attributes } = props as typeof props & {
      node?: unknown;
    };
    const numeric =
      typeof children === "string" && NUMERIC_CELL.test(children.trim());
    return (
      <td
        className={cn(
          "px-4 py-2 text-sm",
          numeric && "whitespace-nowrap tabular-nums",
          className
        )}
        data-streamdown="table-cell"
        {...attributes}
      >
        {children}
      </td>
    );
  },
};

/** Under a finished answer: the model that wrote it, when, copy (the answer's words), helpful or not, regenerate. */
const AnswerFooter = ({
  message,
  label,
  copy,
  vote,
  onVote,
  onRegenerate,
  lens,
  memory,
}: {
  message: ChatMessage;
  label?: ModelLabel;
  /** What the memory took from the question: at the row's right end, always on view. */
  memory?: React.ReactNode;
  /** The shield, when the answer had values hidden: first in the row, under the start of the text. */
  lens?: React.ReactNode;
  copy?: string;
  vote?: boolean;
  onVote?: (messageId: string, up: boolean | null) => void;
  onRegenerate?: (messageId: string) => void;
}) => {
  const t = useTranslations("chat");
  const actions = (
    <>
      <span className="flex items-center gap-1.5">
        {label && <span>{label.title}</span>}
        {label && message.metadata?.createdAt && (
          <span aria-hidden="true">·</span>
        )}
        <When at={message.metadata?.createdAt} />
      </span>
      {copy && <CopyAction text={copy} />}
      {onVote && (
        <>
          <Action
            label={t("voteUp")}
            onClick={() => onVote(message.id, vote === true ? null : true)}
            pressed={vote === true}
          >
            <ThumbsUp className={cn(vote === true && "fill-current")} />
          </Action>
          <Action
            label={t("voteDown")}
            onClick={() => onVote(message.id, vote === false ? null : false)}
            pressed={vote === false}
          >
            <ThumbsDown className={cn(vote === false && "fill-current")} />
          </Action>
        </>
      )}
      {onRegenerate && (
        <Action
          label={t("regenerate")}
          onClick={() => onRegenerate(message.id)}
        >
          <RefreshCw />
        </Action>
      )}
    </>
  );
  // Something stays on view (the pressed shield, the memory's note): the row stays, only the actions hide off the hover.
  if (lens || memory) {
    return (
      <MessageFooter className={cn(TOOLBAR_ROW, "-mt-1 w-full")}>
        {lens}
        <span className={ACTIONS}>{actions}</span>
        {memory && <span className="ml-auto min-w-0 pl-3">{memory}</span>}
      </MessageFooter>
    );
  }
  return (
    <MessageFooter className={cn(TOOLBAR, "-mt-1")}>{actions}</MessageFooter>
  );
};

/** Reasoning parts as one text. */
const reasoningOf = (parts: ChatMessage["parts"]) =>
  parts
    .flatMap((p) => (p.type === "reasoning" ? [p.text] : []))
    .join("\n\n")
    .trim();

/** A block the user answered — «connect X to go on» or the model's questions: the answer carried on after it. */
const answeredBlock = (b: AnswerBlock) =>
  (b.kind === "connect" || b.kind === "ask") &&
  b.part.state === "output-available";

/** Where the answer carried on after the user's last answer: the index of the part after it, 0 when it never paused. */
const resumedAt = (parts: ChatMessage["parts"]) => {
  let at = 0;
  for (const [i, p] of parts.entries()) {
    if (
      (p.type === "tool-request_connection" || p.type === "tool-ask_user") &&
      p.state === "output-available"
    ) {
      at = i + 1;
    }
  }
  return at;
};

type Waiting = Extract<ToolPart, { state: "approval-requested" }>;

/** The work's calls that wait for the user's yes. */
const waitingCalls = (steps: WorkStep[]) =>
  steps.flatMap((s) =>
    s.kind === "tool"
      ? s.calls.filter((c): c is Waiting => c.state === "approval-requested")
      : []
  );

/** Their cards, in the answer: who asks, what would go, yes or no. */
const ApprovalCards = ({
  calls,
  servers,
  onApprove,
}: {
  calls: Waiting[];
  servers: ChatServer[];
  onApprove: (approvalId: string, approved: boolean) => void;
}) => {
  const tMail = useTranslations("mail.tools");
  return calls.map((call) => {
    const look = toolLook(call, servers);
    const mail = isMailTool(call.toolName) ? call.toolName : null;
    return (
      <ApprovalCard
        call={call}
        key={call.approval.id}
        label={mail ? tMail(mail) : look.label}
        onApprove={onApprove}
        server={look.server}
      />
    );
  });
};

/** What an answer shows, read from its parts: the work, the pieces, whether it waits on the user. */
const answerState = (message: ChatMessage | undefined) => {
  const parts = message?.parts ?? [];
  const { steps, answer, blocks } = answerWork(parts);
  const hasWork = steps.length > 0;
  // The blocks up to the user's last answer stand as they were; the answer goes on after them.
  let before = 0;
  for (const [i, b] of blocks.entries()) {
    if (answeredBlock(b)) {
      before = i + 1;
    }
  }
  // The answer has begun (or begun again, after the user answered): its first words or a table.
  const answering = blocks.length > before;
  // Calls waiting for the user's yes: their cards stand in the answer, not in the work.
  const waiting = waitingCalls(steps);
  // Waiting on the user — to connect a service, to allow a call, or to answer: not done, so no footer yet.
  const asking =
    waiting.length > 0 ||
    blocks.some(
      (b) =>
        (b.kind === "connect" || b.kind === "ask") &&
        b.part.state === "input-available"
    );
  // Without tools the status line keeps the reasoning; with them the reasoning is a step of the work. After the user
  // answered, the reasoning since then has its own line, under their answer.
  const resumed = resumedAt(parts);
  const reasoning = hasWork
    ? ""
    : reasoningOf(parts.slice(0, resumed || undefined));
  const resumedReasoning =
    hasWork || before === 0 ? "" : reasoningOf(parts.slice(resumed));
  return {
    answer,
    answering,
    asking,
    before,
    blocks,
    hasWork,
    reasoning,
    resumedReasoning,
    steps,
    waiting,
  };
};

/** The tool calls of the work: the answer's words as the model wrote them are those after the last of them. */
const workIdsOf = (steps: WorkStep[]) =>
  new Set(
    steps.flatMap((s) => {
      if (s.kind === "tool") {
        return s.calls.map((c) => c.toolCallId);
      }
      return s.kind === "thought" || s.kind === "note"
        ? []
        : [s.part.toolCallId];
    })
  );

/**
 * The model's words for each block of words in the answer, in order. When the steps do not split the way the blocks
 * do, all of them stand in the first block.
 */
const modelWordsOf = (blocks: AnswerBlock[], texts: string[]) => {
  const words = new Map<string, string>();
  const textBlocks = blocks.filter((b) => b.kind === "text");
  if (textBlocks.length === texts.length) {
    for (const [i, b] of textBlocks.entries()) {
      words.set(b.key, texts[i] ?? "");
    }
  } else if (textBlocks[0]) {
    words.set(textBlocks[0].key, texts.join("\n\n"));
  }
  return words;
};

/** One piece of an answer: a table, a chart, the metrics, «connect X to go on», the user's answer, or words as markdown. */
const AnswerPiece = ({
  block,
  animating,
  servers,
  onAsk,
  onServerReady,
  seen,
  swap,
  hidden,
}: {
  /** The model's own words for this block, with the record's labels: shown instead of the text while the shield is on. */
  seen?: { text: string | undefined; labels: ModelPayload["labels"] };
  /** A widget (a table, a chart, figures) as the model had its values, while the shield is on. */
  hidden?: ModelPayload["labels"];
  /** The words swap in place: the model's in, or the chat's back. */
  swap?: string;
  block: AnswerBlock;
  /** The last piece while the answer streams: its new words fade in. */
  animating: boolean;
  servers: ChatServer[];
  onAsk?: (toolCallId: string, connected: boolean) => void;
  onServerReady?: (id: string) => void;
}) => {
  if (block.kind === "table") {
    return <AnswerTable labels={hidden} part={block.part} />;
  }
  if (block.kind === "chart") {
    return <AnswerChart labels={hidden} part={block.part} />;
  }
  if (block.kind === "metrics") {
    return <AnswerMetrics labels={hidden} part={block.part} />;
  }
  if (block.kind === "memory-card" || block.kind === "memory-promises") {
    // The memory is the owner's: a shared chat's reader sees the answer's words, not the card (it has no buttons to give).
    if (!onAsk) {
      return null;
    }
    return block.kind === "memory-card" ? (
      <AnswerCard part={block.part} />
    ) : (
      <AnswerPromises part={block.part} />
    );
  }
  if (block.kind === "task") {
    return <TaskDraftCard part={block.part} />;
  }
  if (block.kind === "ask") {
    // Still open, the questions stand in the composer's place; answered, what the user said is their message here.
    return <AskedAnswer part={block.part} />;
  }
  if (block.kind === "connect") {
    // A shared chat's reader cannot connect the owner's service: a request still open is not theirs to answer.
    if (!onAsk && block.part.state === "input-available") {
      return null;
    }
    return (
      <ConnectRequest
        onAnswer={(id, connected) => onAsk?.(id, connected)}
        onServerReady={(id) => onServerReady?.(id)}
        part={block.part}
        servers={servers}
      />
    );
  }
  if (block.kind === "file") {
    return <MadeFile part={block.part} />;
  }
  if (seen) {
    // Another block of words whose model's version stands in the first: it gives way.
    if (seen.text === undefined) {
      return null;
    }
    // In the same place and layout: only the words change. (A surface behind them, as in P31, would be cut by the
    // row's paint containment — `content-visibility` — at the text's edge.)
    return (
      <Bubble className="w-full" variant="ghost">
        <BubbleContent className={cn("w-full overflow-visible", swap)}>
          <SeenMarkdown
            components={MARKDOWN_PARTS}
            labels={seen.labels}
            text={seen.text}
          />
        </BubbleContent>
      </Bubble>
    );
  }
  return (
    <Bubble className="w-full" variant="ghost">
      <BubbleContent className={cn("w-full overflow-visible", swap)}>
        <Streamdown
          animated
          components={MARKDOWN_PARTS}
          isAnimating={animating}
          plugins={{ code }}
        >
          {block.text}
        </Streamdown>
      </BubbleContent>
    </Bubble>
  );
};

/** The answer as the model wrote it, before the values came back (PII-GUARD-PLAN З5): its shield and its words. */
const useAnswerLens = (
  message: ChatMessage | undefined,
  steps: WorkStep[],
  blocks: AnswerBlock[]
) => {
  const t = useTranslations("chat.lens");
  const payload = useContext(ModelPayloadsContext)[message?.id ?? ""];
  const lens = useLens();
  const texts = payload ? answerTexts(payload, workIdsOf(steps)) : [];
  // The model's words and the widgets the server built from the real values: an answer that is only a table with
  // names in it has its shield too.
  const hidden = payload
    ? new Set([
        ...hiddenKeys(texts, payload.labels),
        ...shownKeys(widgetTexts(blocks), payload.labels),
      ]).size
    : 0;
  const words =
    payload && lens.on && hidden > 0
      ? { labels: payload.labels, of: modelWordsOf(blocks, texts) }
      : null;
  return {
    mark:
      hidden > 0 ? (
        <LensMark
          count={hidden}
          label={t("answered")}
          on={lens.on}
          onToggle={lens.handleToggle}
        />
      ) : undefined,
    /** What a block shows: its words keyed by the side shown, so the swap plays in place; the model's while on. */
    of: (block: AnswerBlock) => {
      if (block.kind === "text") {
        return {
          key: `${block.key}:${lens.on}`,
          seen: words
            ? { labels: words.labels, text: words.of.get(block.key) }
            : undefined,
          swap: lens.swap,
        };
      }
      // A widget the server built from a tool result: its words as the model had their values.
      return (block.kind === "table" ||
        block.kind === "chart" ||
        block.kind === "metrics") &&
        words
        ? { hidden: words.labels, key: `${block.key}:${lens.on}` }
        : { key: block.key };
    },
    payload,
  };
};

/**
 * An answer: the status line (the wait, the reasoning folded), then the text as markdown — new words fade in while
 * it streams. Under it, once it is done: the model that wrote it, when, copy and regenerate.
 */
export const AssistantMessage = ({
  message,
  label,
  live,
  onRegenerate,
  vote,
  onVote,
  onApprove,
  onAsk,
  onServerReady,
  servers = NO_SERVERS,
  memory,
  memoryNote,
}: {
  /** The memory's questions about the question this answers (ARCH §19): under the answer once it is done. */
  memory?: React.ReactNode;
  /** What the memory took from it: at the right end of the answer's row of actions. */
  memoryNote?: React.ReactNode;
  /** The user's vote on it: helpful, not, or none. */
  vote?: boolean;
  onVote?: (messageId: string, up: boolean | null) => void;
  /** Absent while the question waits for the stream to start. */
  message?: ChatMessage;
  label?: ModelLabel;
  /** On its way: from the moment the question goes until the last word. */
  live: boolean;
  /** Asks for this answer again; absent while an answer is on its way. */
  onRegenerate?: (messageId: string) => void;
  /** The user's yes or no on a tool call the model asked to make. */
  onApprove?: (approvalId: string, approved: boolean) => void;
  /** The user's answer to «connect X to go on»: connected or not now. */
  onAsk?: (toolCallId: string, connected: boolean) => void;
  /** A server the user just connected from the answer. */
  onServerReady?: (id: string) => void;
  /** The chat's MCP servers: their pictures and prefixes name the tools in the work. */
  servers?: ChatServer[];
}) => {
  const {
    answer,
    answering,
    asking,
    before,
    blocks,
    hasWork,
    reasoning,
    resumedReasoning,
    steps,
    waiting,
  } = answerState(message);
  const lens = useAnswerLens(message, steps, blocks);
  const piece = (block: AnswerBlock, i: number) => {
    const seen = lens.of(block);
    return (
      <AnswerPiece
        animating={live && i === blocks.length - 1}
        block={block}
        key={seen.key}
        onAsk={onAsk}
        onServerReady={onServerReady}
        hidden={"hidden" in seen ? seen.hidden : undefined}
        seen={"seen" in seen ? seen.seen : undefined}
        servers={servers}
        swap={seen.swap}
      />
    );
  };
  return (
    <Message>
      <MessageContent className="gap-2">
        <Activity
          reasoning={reasoning}
          reasoningMs={before > 0 ? undefined : message?.metadata?.reasoningMs}
          working={before === 0 && live && !hasWork && !answering}
        />
        {hasWork && (
          <ActivityBlock
            payload={lens.payload}
            servers={servers}
            steps={steps}
            metadata={message?.metadata}
            working={live && !answering}
          />
        )}
        {onApprove && (
          <ApprovalCards
            calls={waiting}
            onApprove={onApprove}
            servers={servers}
          />
        )}
        {blocks.slice(0, before).map(piece)}
        {/* Carried on after the user answered: the wait and the new reasoning show under their answer, not above. */}
        {before > 0 && !hasWork && (
          <Activity reasoning={resumedReasoning} working={live && !answering} />
        )}
        {blocks.slice(before).map((block, i) => piece(block, before + i))}
        {answering && (
          <WebSources
            parts={steps.flatMap((s) => (s.kind === "web" ? [s.part] : []))}
          />
        )}
        {!live && message && !asking && (
          <>
            <AnswerFooter
              copy={answer || undefined}
              label={label}
              lens={lens.mark}
              memory={memoryNote}
              message={message}
              onRegenerate={onRegenerate}
              onVote={onVote}
              vote={vote}
            />
            {memory}
          </>
        )}
      </MessageContent>
    </Message>
  );
};
