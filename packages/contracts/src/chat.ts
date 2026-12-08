import type { UIMessage } from "ai";
import { z } from "zod";

import type { ChartInput, ChartOutput } from "./chart";
import { FILES_PER_MESSAGE } from "./files";
import type { FileKind } from "./files";
import type { ShowCardOutput, ShowPromisesOutput } from "./memory";
import type { MetricsInput, MetricsOutput } from "./metrics";
import type { TableInput, TableOutput } from "./table";
import type { TaskDraft, TaskDraftOutput } from "./tasks";
import type {
  WebFetchInput,
  WebFetchOutput,
  WebSearchInput,
  WebSearchOutput,
} from "./web";

// Chat (ARCH §5.3, §6.1): messages are stored and sent as AI SDK UI messages. Our own data parts (`data-status`,
// M3.2) and tools (M4) extend `ChatMessage` when they arrive.

/**
 * What a message carries besides its parts: when it was written (the thread's toolbar says it; stored messages
 * take it from their row), the model that wrote an answer (our `models.id`) and how long it reasoned before its
 * first word, as the server measured it.
 */
export const chatMessageMetadataSchema = z.object({
  /** The memory's cards the question mentions with `@` (Д4), by id: the chat reads exactly those, not whoever shares a name. */
  cards: z
    .array(z.object({ id: z.uuid(), name: z.string().max(200) }))
    .max(10)
    .optional(),
  createdAt: z.iso.datetime().optional(),
  modelId: z.uuid().optional(),
  reasoningMs: z.number().int().nonnegative().optional(),
  /** How long each step took, by its key — a tool call's id, `reasoning:N` or `text:N` for the N-th thought or note of the answer; a step the server did not see through — none. */
  stepMs: z.record(z.string(), z.number().int().nonnegative()).optional(),
  /** When each step began (the server's clock, ms since 1970), by the same key: the time of a step still going. */
  stepStartedAt: z
    .record(z.string(), z.number().int().nonnegative())
    .optional(),
  /** What the answer sent the model a step, on average — its input tokens (cached ones too) by its steps. A heavy one
   * offers to compact the chat (D37). */
  stepTokens: z.number().int().nonnegative().optional(),
  /** How long the work with tools took, to its last tool result, as the server measured it. */
  workMs: z.number().int().nonnegative().optional(),
});
export type ChatMessageMetadata = z.infer<typeof chatMessageMetadataSchema>;

/**
 * A chat compacted (D37): the summary a service model wrote of everything before it, which the chat's model goes on
 * from; how many messages it covers, and the model that wrote it. Stored — the one data part that is.
 */
// oxlint-disable-next-line typescript/consistent-type-definitions -- a Record for AI SDK, as below
export type CompactionData = {
  summary: string;
  messages: number;
  modelId?: string;
};

/**
 * Data the stream sends besides the answer; `title` — a new chat's name from the titles model, `naming` — that the
 * request for it has begun, so the sidebar shows the chat being named, `clock` — the server's time now, so the page can
 * count a running step from the server's clock, `phase` — what the work waits for between steps: the data protection
 * masking the call, or the model (none of them is stored); `compaction` — a stored compaction message's own part
 * (above).
 */
// A type alias, not an interface: AI SDK wants a Record, and an interface is not assignable to one.
// oxlint-disable-next-line typescript/consistent-type-definitions -- see above
export type ChatDataParts = {
  title: string;
  naming: boolean;
  clock: number;
  phase: WorkPhase;
  compaction: CompactionData;
};

/** What the work waits for between its steps: the data protection masking the call, or the model's next step. */
export type WorkPhase = "masking" | "model";

/**
 * Our own tools (MCP tools arrive as dynamic tools): the table and the chart drawn in the answer, searching the web
 * and reading its pages, reading the user's attached files, and the search a big server's tools are found with (AI SDK's tool search).
 */
// oxlint-disable-next-line typescript/consistent-type-definitions -- a Record for AI SDK, as above
export type ChatTools = {
  find_tools: {
    input: { query: string };
    output: { tools: { name: string; description?: string }[] };
  };
  /** The model asks the user to connect a per-user server this answer needs; the user's answer comes back as output. */
  request_connection: {
    input: RequestConnectionInput;
    output: RequestConnectionOutput;
  };
  /** A periodic task drafted in the chat (P11): drawn as its card, created by the person. */
  draft_task: { input: TaskDraft; output: TaskDraftOutput };
  /** The model asks the user what only they know; the user's answer comes back as output, drawn as their message. */
  ask_user: { input: AskUserInput; output: AskUserOutput };
  /** The clock: the model has none of its own. Not drawn in the answer. */
  current_time: {
    input: { timeZone?: string };
    output: { local: string; timeZone: string; utc: string };
  };
  /** Reads an attached file as text, a page at a time; a failure comes back as `{ error }`, not as a thrown error. */
  read_attachment: {
    input: { id: string; page?: number };
    output:
      | {
          name: string;
          page: number;
          pages: number;
          text: string;
          note?: string;
        }
      | { error: string };
  };
  /** Loads a skill's instructions by its name; a skill not there comes back as `{ error }`. */
  load_skill: {
    input: { name: string };
    output:
      | {
          name: string;
          instructions: string;
          files: { path: string; text: boolean }[];
        }
      | { error: string };
  };
  /** Reads a text file of a skill's folder. */
  read_skill_file: {
    input: { name: string; path: string };
    output:
      | {
          name: string;
          path: string;
          content?: string;
          image?: { mediaType: string };
          note?: string;
        }
      | { error: string };
  };
  /** A card in the answer with its open promises, where they are marked done or moved (Д1). */
  show_card: { input: { id?: string; name?: string }; output: ShowCardOutput };
  /** The open promises as a list in the answer (Д1). */
  show_promises: {
    input: { card?: string; overdueOnly?: boolean };
    output: ShowPromisesOutput;
  };
  /** Python in the chat's sandbox box (D47); a refusal (busy, lost) comes back as `{ error }`. */
  run_code: { input: { code: string }; output: RunCodeOutput };
  /** A file from the box handed over to the user: a file of the chat. */
  share_file: {
    input: { path: string; name?: string };
    output:
      | {
          id: string;
          name: string;
          kind: FileKind;
          mediaType: string;
          size: number;
        }
      | { error: string };
  };
  /** A JSON table the code wrote, loaded for the table and chart tools (their `from.ref`). */
  load_data: {
    input: { path: string };
    output:
      | { ref: string; columns: string[]; rows: number; data?: unknown[] }
      | { error: string };
  };
  /** A skill's folder put into the box, to run its scripts. */
  run_skill_files: {
    input: { name: string };
    output: { folder: string; files: string[] } | { error: string };
  };
  /** A file handed over earlier, put back in the box. */
  use_file: {
    input: { id: string };
    output: { path: string } | { error: string };
  };
  show_chart: { input: ChartInput; output: ChartOutput };
  show_metrics: { input: MetricsInput; output: MetricsOutput };
  show_table: { input: TableInput; output: TableOutput };
  web_fetch: { input: WebFetchInput; output: WebFetchOutput };
  web_search: { input: WebSearchInput; output: WebSearchOutput };
};

/** What run_code answers the model: the run's output, or why it did not run. */
export interface RunCodeOutput {
  /** The first call of an answer: whether the box is new or the chat's last one, and the files in it. */
  box?: string;
  files?: string[];
  exitCode?: number | null;
  stdout?: string;
  stderr?: string;
  note?: string;
  /** Which limit stopped the run: the person is told it in their language. */
  limit?: "time" | "memory";
  truncated?: string;
  error?: string;
}

export type ChatMessage = UIMessage<
  ChatMessageMetadata,
  ChatDataParts,
  ChatTools
>;

/** A label the model saw instead of a value (PII-GUARD-PLAN З4): its type and the value it stands for. */
export interface ModelLabel {
  label: string;
  type: string;
  value: string;
}

/** One tool call of a step as the model saw it: what it wrote to the tool, what it got back. */
export interface ModelToolView {
  toolCallId: string;
  input?: string;
  output?: string;
}

/** One step of an answer as the model wrote it, before the values were restored. */
export interface ModelStepView {
  text?: string;
  tools: ModelToolView[];
}

/**
 * What the model saw for one message (PII-GUARD-PLAN З4, P31): the person's message as it went, or an
 * answer's steps as the model wrote them; with the labels in them. Kept only when data protection was on.
 */
export interface ModelPayload {
  labels: ModelLabel[];
  /** The person's message as the model got it. */
  text?: string;
  /** An answer's steps (the sum-up pass is a step too). */
  steps?: ModelStepView[];
}

/** What `POST /api/chat` answers instead of a stream; the chat screen says it in the user's language. */
export const chatErrorCodes = [
  "unauthorized",
  "bad-request",
  "forbidden",
  "model-unavailable",
  "generation-failed",
  "context-full",
  "guard-unavailable",
  "too-fast",
  "daily-limit",
  "updating",
] as const;
export type ChatErrorCode = (typeof chatErrorCodes)[number];

export const chatRoles = ["user", "assistant", "system"] as const;
export type ChatRole = (typeof chatRoles)[number];

/** Who may open a chat: its owner only, or anyone signed in to this Metobe by the link — to read, not to write. */
export const chatVisibilities = ["private", "team"] as const;
export type ChatVisibility = (typeof chatVisibilities)[number];

/** `task_run` — a periodic task's run (ARCH §16): an ordinary chat, the journal of its work; it stays out of the chat list. */
export const chatKinds = ["chat", "task_run"] as const;
export type ChatKind = (typeof chatKinds)[number];

/** A new chat is named by its first line until real titles arrive (M3.3); the sidebar shows it before the server. */
export const chatTitleFrom = (text: string) => {
  const line = text.trim().split("\n")[0]?.trim() ?? "";
  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
};

/** «Connect X to go on»: which server (its key) and, in a line, why this answer needs it. */
export const requestConnectionInputSchema = z.object({
  reason: z.string().min(1).max(300),
  server: z.string().min(1).max(100),
});
export type RequestConnectionInput = z.infer<
  typeof requestConnectionInputSchema
>;

/** Whether the server is connected now — as the server saw it, not as the client said. */
export const requestConnectionOutputSchema = z.object({
  connected: z.boolean(),
});
export type RequestConnectionOutput = z.infer<
  typeof requestConnectionOutputSchema
>;

/**
 * The model asks the user what only they know (a period, whom to write to): 1–4 questions, each with 2–4 choices.
 * A written answer is always welcome — the interface adds the field, the model does not list «other».
 */
export const askUserInputSchema = z.object({
  questions: z
    .array(
      z.object({
        header: z
          .string()
          .min(1)
          .max(24)
          .describe(
            "The question's short name over the choices, a word or two of at most 12 characters: «Период», «Кому»."
          ),
        multiSelect: z
          .boolean()
          .optional()
          .describe("True when several choices may be picked together."),
        options: z
          .array(
            z.object({
              description: z
                .string()
                .max(200)
                .optional()
                .describe(
                  "What this choice means or leads to, in a few words."
                ),
              label: z
                .string()
                .min(1)
                .max(80)
                .describe("The choice itself, one to five words."),
            })
          )
          .min(2)
          .max(4),
        question: z
          .string()
          .min(1)
          .max(300)
          .describe(
            "The full question in the user's language, ending with a question mark."
          ),
      })
    )
    .min(1)
    .max(4),
});
export type AskUserInput = z.infer<typeof askUserInputSchema>;

/** What the user said, by the question's text: picked labels and their own words. `skipped` — they let the model decide. */
export const askUserOutputSchema = z.object({
  answers: z.record(z.string(), z.array(z.string())),
  skipped: z.boolean(),
});
export type AskUserOutput = z.infer<typeof askUserOutputSchema>;

/** A generous bound for one message: long pastes are normal, a runaway client is not. */
const MAX_TEXT = 100_000;

const textPartSchema = z.object({
  text: z.string().min(1).max(MAX_TEXT),
  type: z.literal("text"),
});

/** An attachment (D33): our URL only — the server takes the name and the type from its own row. */
const filePartSchema = z.object({
  filename: z.string().max(255).optional(),
  mediaType: z.string().max(100),
  type: z.literal("file"),
  url: z.string().regex(/^\/api\/files\/[0-9a-f-]{36}$/u),
});

/** The one message the client sends; the history comes from the database. Text, files, or both. */
export const userMessageSchema = z.object({
  id: z.uuid(),
  /**
   * What the client may say about the message beyond its words: the memory's cards it mentions with `@` (Д4). The
   * rest of the metadata — the time, the model — is the server's; without this the cards were dropped on the way in,
   * so the mention was neither kept with the message nor read from the memory by id.
   */
  metadata: chatMessageMetadataSchema.pick({ cards: true }).optional(),
  parts: z
    .array(z.union([textPartSchema, filePartSchema]))
    .min(1)
    .max(20)
    .refine(
      (parts) =>
        parts.filter((p) => p.type === "file").length <= FILES_PER_MESSAGE,
      {
        message: "too many files",
      }
    ),
  role: z.literal("user"),
});

/**
 * The user's answers to «ask first?» on the last answer's tool calls: which answer, and yes or no per request. Only
 * the decisions travel — the server applies them to its own copy of the answer and carries it on.
 */
export const approvalsSchema = z
  .object({
    answers: z
      .array(
        z.object({
          approved: z.boolean(),
          id: z.string().min(1).max(200),
          reason: z.string().max(500).optional(),
        })
      )
      .max(20)
      .default([]),
    /** The user's answers to «connect X to go on», by tool call; the server checks the connection itself. */
    connections: z
      .array(
        z.object({ connected: z.boolean(), id: z.string().min(1).max(200) })
      )
      .max(10)
      .default([]),
    messageId: z.uuid(),
    /** The user's answers to the model's questions, by tool call; the server keeps only answers to questions it asked. */
    questions: z
      .array(
        z.object({
          answers: z
            .record(
              z.string().max(300),
              z.array(z.string().trim().min(1).max(500)).max(5)
            )
            .default({}),
          id: z.string().min(1).max(200),
          skipped: z.boolean().default(false),
        })
      )
      .max(5)
      .default([]),
  })
  .refine(
    (a) => a.answers.length + a.connections.length + a.questions.length > 0,
    { message: "an approval, a connection or an answer" }
  );
export type Approvals = z.infer<typeof approvalsSchema>;

/**
 * `POST /api/chat`: a new message from the user with the model to answer it (our `models.id` — the source is looked
 * up from it), or the user's answers to the last answer's approvals — carried on by the model that asked.
 */
export const chatRequestSchema = z
  .object({
    approvals: approvalsSchema.optional(),
    id: z.uuid(),
    /** «Что поручить?»: the person sets up a periodic task (P11). */
    intent: z.literal("task").optional(),
    message: userMessageSchema.optional(),
    modelId: z.uuid().optional(),
  })
  .refine((r) => (r.message ? Boolean(r.modelId) : Boolean(r.approvals)), {
    message: "a message with its model, or approvals",
  })
  .refine((r) => !(r.message && r.approvals), {
    message: "not both",
  });
export type ChatRequest = z.infer<typeof chatRequestSchema>;
