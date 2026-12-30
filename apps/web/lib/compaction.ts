import type { ChatMessage } from "@metobe/contracts/chat";
import {
  compactedHistory,
  enoughQuestions,
  overBudget,
  summaryForModel,
  waitsOnUser,
} from "@metobe/core/compact-transcript";

export { compactionOf } from "@metobe/core/compact-transcript";

/** An answer that sent the model this much a step on average offers to compact the chat. */
export const HEAVY_STEP_TOKENS = 40_000;

/** The latest summary and everything it does not cover. A system marker is never sent as instructions. */
export const fromCompaction = (messages: ChatMessage[]): ChatMessage[] => {
  const { earlier, marker, rest } = compactedHistory(messages);
  if (!marker || earlier === null) {
    return rest;
  }
  const summary: ChatMessage = {
    id: `summary-${marker.id}`,
    parts: [{ text: summaryForModel(earlier), type: "text" }],
    role: "user",
  };
  return [summary, ...rest];
};

/** The answer id lets «Не сейчас» hide this offer until the next heavy answer. A small context window can
 * reach its own budget before 40k. Keep the manual option when an automatic attempt did not finish. */
export const heavyAnswer = (messages: ChatMessage[]): string | null => {
  const last = messages.at(-1);
  if (
    last?.role !== "assistant" ||
    ((last.metadata?.stepTokens ?? 0) < HEAVY_STEP_TOKENS &&
      !overBudget(last)) ||
    waitsOnUser(last) ||
    !enoughQuestions(messages)
  ) {
    return null;
  }
  return last.id;
};
