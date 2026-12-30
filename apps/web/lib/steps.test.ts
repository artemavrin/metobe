import { generateText, isStepCount, tool } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { MAX_STEPS, answerSteps, lastStepAnswers } from "./steps";

const usage = {
  inputTokens: {
    cacheRead: undefined,
    cacheWrite: undefined,
    noCache: 1,
    total: 1,
  },
  outputTokens: { reasoning: undefined, text: 1, total: 1 },
};

describe("the last step of an answer", () => {
  it("counts steps across approvals and always leaves room to answer", () => {
    expect(answerSteps(100_000).limit).toBe(50);
    const steps = Array.from({ length: 48 }, () => ({
      type: "step-start" as const,
    }));
    const previous = { id: "a1", parts: steps, role: "assistant" as const };
    const { limit } = answerSteps(100_000, {
      ...previous,
      parts: [...steps, { text: "Уточняю", type: "text" }],
    });
    expect(limit).toBe(2);
    const step = { instructions: undefined, limit, messages: [] };
    expect(lastStepAnswers({ ...step, stepNumber: 0 })).toBeUndefined();
    expect(lastStepAnswers({ ...step, stepNumber: 1 })?.toolChoice).toBe(
      "none"
    );
    expect(
      answerSteps(100_000, { ...previous, parts: [...steps, ...steps] }).limit
    ).toBe(1);
  });

  it("answers in words instead of calling tools forever", async () => {
    // A model that calls a tool whenever it may, and answers only when it cannot.
    const model = new MockLanguageModelV4({
      doGenerate: (options) =>
        Promise.resolve(
          (options.tools ?? []).length > 0
            ? {
                content: [
                  {
                    input: "{}",
                    toolCallId: `c${Math.random()}`,
                    toolName: "look",
                    type: "tool-call",
                  },
                ],
                finishReason: { raw: undefined, unified: "tool-calls" },
                usage,
                warnings: [],
              }
            : {
                content: [{ text: "Вот что удалось найти.", type: "text" }],
                finishReason: { raw: undefined, unified: "stop" },
                usage,
                warnings: [],
              }
        ),
    });
    const result = await generateText({
      instructions: "Сервисы чата: …",
      model,
      prepareStep: lastStepAnswers,
      prompt: "у кого скоро день рождения",
      stopWhen: isStepCount(MAX_STEPS),
      tools: {
        look: tool({
          execute: () => ({ found: false }),
          inputSchema: z.object({}),
        }),
      },
    });
    expect(model.doGenerateCalls).toHaveLength(MAX_STEPS);
    const last = model.doGenerateCalls.at(-1);
    expect(last?.tools ?? []).toEqual([]);
    expect(JSON.stringify(last?.prompt)).toContain("No more tool calls");
    expect(JSON.stringify(last?.prompt)).toContain("Сервисы чата");
    // The last turn asks for the answer itself: a reasoning model heeds it more than its instructions.
    const turn = last?.prompt.at(-1);
    expect(turn?.role).toBe("user");
    expect(JSON.stringify(turn)).toContain("Write your final answer");
    expect(result.text).toBe("Вот что удалось найти.");
  });

  it("leaves the steps before it alone", () => {
    expect(
      lastStepAnswers({ instructions: undefined, messages: [], stepNumber: 0 })
    ).toBeUndefined();
    expect(
      lastStepAnswers({
        instructions: undefined,
        messages: [],
        stepNumber: MAX_STEPS - 2,
      })
    ).toBeUndefined();
  });
});
