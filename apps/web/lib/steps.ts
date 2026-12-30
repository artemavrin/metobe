import type { ChatMessage } from "@metobe/contracts/chat";
import type { Instructions, ModelMessage, TextStreamPart, ToolSet } from "ai";

/**
 * A report can take more than twenty model steps. Reserve the last step for an answer, and count the steps
 * already taken before a question or approval so a continuation cannot reset the tool budget.
 */
export const MAX_STEPS = 50;

/** One counter for the work, its optional sum-up and any steps before an approval. Older answers may have no
 * usage. Count those steps towards the limit without treating their input as zero. */
export const answerSteps = (stepBudget: number, previous?: ChatMessage) => {
  const taken =
    previous?.parts.filter((p) => p.type === "step-start").length ?? 0;
  const average = previous?.metadata?.stepTokens;
  let measured = average === undefined ? 0 : taken;
  let input = measured * (average ?? 0);
  return {
    limit: Math.max(1, MAX_STEPS - taken),
    metadata: (part: TextStreamPart<ToolSet>) => {
      if (part.type === "finish-step" && part.usage.inputTokens !== undefined) {
        measured += 1;
        input += part.usage.inputTokens;
      }
      if (part.type === "finish" && measured > 0) {
        return { stepBudget, stepTokens: Math.round(input / measured) };
      }
    },
  };
};

export const ANSWER_NOW =
  "No more tool calls are possible in this answer. Answer the user now with what you have found; say plainly what you could not find out.";

/**
 * The same, as the last message of the conversation: a reasoning model goes by the last turn more than by its
 * instructions, and without it may go on planning the next call and say nothing at all.
 */
export const ANSWER_NOW_TURN =
  "[The step limit of this answer is reached: no more tools.] Write your final answer to my question now, in my language, from what you have found so far. Say plainly what you could not find out.";

/**
 * The last step answers: no tools on it, and the model told so twice — in its instructions and as the last turn.
 * Otherwise an answer cut by the step limit ends on a thought, with nothing said to the user.
 */
export const lastStepAnswers = ({
  stepNumber,
  limit = MAX_STEPS,
  instructions,
  messages,
}: {
  stepNumber: number;
  limit?: number;
  instructions: Instructions | undefined;
  messages: ModelMessage[];
}) => {
  if (stepNumber < limit - 1) {
    return;
  }
  const said = typeof instructions === "string" ? instructions : "";
  return {
    activeTools: [],
    instructions: said ? `${said}\n\n${ANSWER_NOW}` : ANSWER_NOW,
    messages: [
      ...messages,
      { content: ANSWER_NOW_TURN, role: "user" as const },
    ],
    toolChoice: "none" as const,
  };
};
