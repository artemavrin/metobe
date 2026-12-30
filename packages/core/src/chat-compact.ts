import "server-only";
import type { ChatMessage, CompactionData } from "@metobe/contracts/chat";
import { APICallError, generateText } from "ai";

import { getLanguageModel } from "./ai";
import { getChatModel, listMessages, saveMessages } from "./chat";
import type { ChatModel } from "./chat";
import { recordRun } from "./chat-run";
import {
  CHARS_PER_TOKEN,
  chunksOf,
  compactInstructions,
  compactPrompt,
  enoughQuestions,
  overBudget,
  waitsOnUser,
  transcriptOf,
} from "./compact-transcript";
import { getSlotModel } from "./model-slots";

// «Сжать чат» (D37): a service model writes the summary of the conversation so far; the summary goes into the history
// as a message of its own, and from then on the chat's model gets the summary and what follows it — the user keeps
// every message. An automatic summary leaves the newest turn out and is limited to a single prompt.

/** The service model reads at most this share of its window at once; the rest of a long chat in further parts. */
const WINDOW_SHARE = 0.5;
/** A window not stated: read as Anthropic's default trigger would — 100k tokens. */
const DEFAULT_WINDOW = 200_000;
/**
 * A summary is long by design (it replaces the chat), and may take its time on a slow model. The limit is well over
 * the length the prompt asks for: a repeated compaction carries the earlier summary over, and one cut off is lost.
 * Only what is written is paid for. A model with a small window is asked for a quarter of it at most.
 */
const MAX_OUTPUT_TOKENS = 32_000;
const OUTPUT_SHARE = 0.25;
const TIMEOUT_MS = 300_000;

export type CompactResult =
  | { ok: true; message: ChatMessage }
  | {
      ok: false;
      reason: "short" | "waiting" | "no-model" | "failed" | "busy" | "skipped";
    };

/** The model the chat's last answer was by: what writes the summary when no service model has the job. */
const chatModelOf = (messages: ChatMessage[]) => {
  // The last answer's model (toReversed is past the web app's ES2022 target).
  let id: string | undefined;
  for (const m of messages) {
    id = (m.role === "assistant" ? m.metadata?.modelId : undefined) ?? id;
  }
  return id ? getChatModel(id) : Promise.resolve(null);
};

/**
 * The summary in one call; a provider that refuses `reasoning: "none"` (older reasoning models answer 400) is asked
 * once more with its default, as for chat titles.
 */
const summarize = async (
  model: Awaited<ReturnType<typeof getLanguageModel>>,
  locale: string,
  part: string,
  earlier: string | null,
  automatic: boolean,
  contextWindow: number | null
) => {
  const call = {
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    instructions: compactInstructions(locale),
    maxOutputTokens: Math.min(
      MAX_OUTPUT_TOKENS,
      Math.floor((contextWindow ?? DEFAULT_WINDOW) * OUTPUT_SHARE)
    ),
    maxRetries: automatic ? 0 : 1,
    model,
    prompt: compactPrompt(part, earlier),
  };
  try {
    return await generateText({ ...call, reasoning: "none" });
  } catch (error) {
    if (
      !automatic &&
      APICallError.isInstance(error) &&
      error.statusCode === 400
    ) {
      return generateText(call);
    }
    throw error;
  }
};

/** Runs the parts one after another, the summary so far carried into the next — each a run of its own in the usage. */
const summarizeAll = async (run: {
  automatic: boolean;
  chunks: string[];
  earlier: string | null;
  model: ChatModel;
  chatId: string;
  userId: string;
  locale: string;
}) => {
  const languageModel = await getLanguageModel(
    run.model.sourceId,
    run.model.modelId,
    { session: run.chatId }
  );
  let summary = run.earlier;
  for (const part of run.chunks) {
    const started = Date.now();
    try {
      // oxlint-disable-next-line eslint/no-await-in-loop -- each part needs the summary of the parts before it
      const result = await summarize(
        languageModel,
        run.locale,
        part,
        summary,
        run.automatic,
        run.model.contextWindow
      );
      const text = result.text.trim();
      // One cut off at the limit is kept: most of the chat's summary is worth more to it than none.
      const complete =
        text.length > 0 &&
        (result.finishReason === "stop" || result.finishReason === "length");
      // oxlint-disable-next-line eslint/no-await-in-loop -- recorded as it happens, so a failure later still counts this
      await recordRun({
        chatId: run.chatId,
        latencyMs: Date.now() - started,
        model: run.model,
        providerMetadata: result.providerMetadata,
        purpose: "compact",
        status: complete ? "ok" : "error",
        usage: result.totalUsage,
        userId: run.userId,
      });
      if (!complete) {
        return null;
      }
      summary = text;
    } catch (error) {
      try {
        // oxlint-disable-next-line eslint/no-await-in-loop -- the failed call is billed too
        await recordRun({
          chatId: run.chatId,
          latencyMs: null,
          model: run.model,
          purpose: "compact",
          status: "error",
          userId: run.userId,
        });
      } catch (recordError) {
        console.error(
          "chat: could not record a failed compaction",
          recordError
        );
      }
      throw error;
    }
  }
  return summary;
};

interface CompactionRequest {
  chatId: string;
  userId: string;
  locale: string;
  /** Only a freshly completed answer can trigger an automatic compaction. Check its id against stored history. */
  automaticFor?: string;
}

const planSummary = (
  messages: ChatMessage[],
  automatic: boolean,
  contextWindow: number | null
) => {
  const covered = automatic
    ? messages.map((m) => m.role).lastIndexOf("user")
    : messages.length;
  const { blocks, earlier } = transcriptOf(
    messages.slice(0, covered),
    automatic
  );
  const window = contextWindow ?? DEFAULT_WINDOW;
  const maxChars = Math.floor(window * WINDOW_SHARE * CHARS_PER_TOKEN);
  if (!blocks.length) {
    return null;
  }
  // No clipping or chain of paid calls in automatic mode. A larger history can still be compacted manually.
  if (
    automatic &&
    compactPrompt(blocks.join("\n\n"), earlier).length >
      Math.min(maxChars, DEFAULT_WINDOW * WINDOW_SHARE * CHARS_PER_TOKEN)
  ) {
    return null;
  }
  return { chunks: chunksOf(blocks, maxChars), covered, earlier };
};

const writeSummary = async (run: CompactionRequest): Promise<CompactResult> => {
  const messages = await listMessages(run.chatId);
  const last = messages.at(-1);
  const automatic = run.automaticFor !== undefined;
  if (automatic && (last?.id !== run.automaticFor || !overBudget(last))) {
    return { ok: false, reason: "skipped" };
  }
  if (!enoughQuestions(messages)) {
    return { ok: false, reason: "short" };
  }
  // An overflow may leave an unanswered question at the end. Manual compaction must still be able to recover.
  if (!last || waitsOnUser(last)) {
    return { ok: false, reason: "waiting" };
  }
  // An automatic pass may only use the configured service model, never a potentially costly chat fallback.
  const model =
    (await getSlotModel("summaries")) ??
    (automatic ? null : await chatModelOf(messages));
  if (!model) {
    return { ok: false, reason: automatic ? "skipped" : "no-model" };
  }
  const plan = planSummary(messages, automatic, model.contextWindow);
  if (!plan) {
    return { ok: false, reason: automatic ? "skipped" : "short" };
  }
  let summary: string | null;
  try {
    summary = await summarizeAll({ ...run, ...plan, automatic, model });
  } catch (error) {
    console.error("chat: could not compact", run.chatId, model.id, error);
    return { ok: false, reason: "failed" };
  }
  if (!summary) {
    return { ok: false, reason: "failed" };
  }
  const data: CompactionData = {
    ...(automatic ? { automatic: true } : {}),
    messages: plan.covered,
    modelId: model.id,
    summary,
  };
  const message: ChatMessage = {
    id: crypto.randomUUID(),
    metadata: { createdAt: new Date().toISOString() },
    parts: [{ data, type: "data-compaction" }],
    role: "system",
  };
  if (!(await saveMessages(run.chatId, [message], last.id))) {
    return { ok: false, reason: "skipped" };
  }
  return { message, ok: true };
};

// One app process (D2). Share the guard across route bundles, including manual clicks in other tabs.
const KEY = Symbol.for("metobe.compactions");
const global = globalThis as { [KEY]?: Set<string> };
global[KEY] ??= new Set<string>();
const writing = global[KEY];

export const compactChat = async (
  run: CompactionRequest
): Promise<CompactResult> => {
  if (writing.has(run.chatId)) {
    return { ok: false, reason: "busy" };
  }
  writing.add(run.chatId);
  try {
    return await writeSummary(run);
  } finally {
    writing.delete(run.chatId);
  }
};
