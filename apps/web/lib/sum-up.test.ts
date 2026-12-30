import { stepCountIs, streamText, tool, toUIMessageStream } from "ai";
import type { UIMessageChunk } from "ai";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { answerSteps } from "./steps";
import { saidNothing, streamAnswer, sumUpPrompt } from "./sum-up";

const usage = {
  inputTokens: {
    cacheRead: undefined,
    cacheWrite: undefined,
    noCache: 1,
    total: 1,
  },
  outputTokens: { reasoning: undefined, text: 1, total: 1 },
};

/** A model that streams these words, then stops. */
const saying = (text: string, input = 1) =>
  new MockLanguageModelV4({
    doStream: () =>
      Promise.resolve({
        stream: convertArrayToReadableStream([
          { type: "stream-start", warnings: [] },
          { id: "t", type: "text-start" },
          { delta: text, id: "t", type: "text-delta" },
          { id: "t", type: "text-end" },
          {
            finishReason: { raw: undefined, unified: "stop" },
            type: "finish",
            usage: {
              ...usage,
              inputTokens: {
                ...usage.inputTokens,
                noCache: input,
                total: input,
              },
            },
          },
        ]),
      }),
  });

const run = async (first: string, second: string, carried?: number) => {
  const answering = saying(second, 80_000);
  const chunks: UIMessageChunk[] = [];
  const steps = answerSteps(
    100_000,
    carried === undefined
      ? undefined
      : {
          id: "approval",
          metadata: { stepTokens: carried },
          parts: [{ type: "step-start" }, { type: "step-start" }],
          role: "assistant",
        }
  );
  await streamAnswer({
    first: streamText({
      model: saying(first, 120_000),
      prompt: "прибыль Тверской за сентябрь",
    }),
    stopped: () => false,
    sumUp: (work) => streamText({ model: answering, ...sumUpPrompt("", work) }),
    toUI: (stream, options) =>
      toUIMessageStream({
        messageMetadata: ({ part }) => steps.metadata(part),
        stream,
        ...options,
      }),
    write: (chunk) => chunks.push(chunk),
  });
  const words = chunks
    .flatMap((c) => (c.type === "text-delta" ? [c.delta] : []))
    .join("");
  return { answering, chunks, words };
};

describe("an answer that said nothing", () => {
  it("counts the steps taken before an approval in the average", async () => {
    const { chunks } = await run("Готово", "", 60_000);
    expect(chunks.at(-1)).toMatchObject({
      messageMetadata: { stepBudget: 100_000, stepTokens: 80_000 },
    });
  });

  it("is answered in the same message, with no word from the user", async () => {
    const { answering, chunks, words } = await run(
      "\n\n",
      "Валовая прибыль — 3 658 672,75 ₽."
    );
    expect(words).toContain("3 658 672,75");
    // One message: one start, one finish, the sum-up told to answer now as the last turn.
    expect(chunks.filter((c) => c.type === "start")).toHaveLength(1);
    expect(chunks.filter((c) => c.type === "finish")).toHaveLength(1);
    expect(chunks.at(-1)).toMatchObject({
      messageMetadata: { stepBudget: 100_000, stepTokens: 100_000 },
    });
    expect(JSON.stringify(answering.doStreamCalls[0]?.prompt.at(-1))).toContain(
      "Write your final answer"
    );
    expect(answering.doStreamCalls[0]?.tools ?? []).toEqual([]);
  });

  it("leaves an answer that said something as it is", async () => {
    const { answering, chunks } = await run(
      "Валовая прибыль — 3,66 млн ₽.",
      "лишнее"
    );
    expect(answering.doStreamCalls).toHaveLength(0);
    const finish = chunks.filter((c) => c.type === "finish");
    expect(finish).toHaveLength(1);
    expect(finish[0]).toMatchObject({
      finishReason: "stop",
      messageMetadata: { stepBudget: 100_000, stepTokens: 120_000 },
    });
  });

  it("counts blank lines as nothing", () => {
    expect(saidNothing([{ text: " \n\n " }])).toBe(true);
    expect(saidNothing([{ text: "Готово." }])).toBe(false);
    expect(saidNothing([])).toBe(false);
    // Stopped on a call the user answers (a question, «connect X», an approval): waiting, not silent.
    expect(
      saidNothing([
        { text: "\n\n", toolCalls: [{ toolCallId: "c1" }], toolResults: [] },
      ])
    ).toBe(false);
    // Out of steps with every call answered: silent — the sum-up answers.
    expect(
      saidNothing([
        {
          text: "",
          toolCalls: [{ toolCallId: "c1" }],
          toolResults: [{ toolCallId: "c1" }],
        },
      ])
    ).toBe(true);
  });
});

describe("the sum-up pass after work with tools", () => {
  it("sees every step of the work, not only the last", async () => {
    // Two steps call a tool, the third says nothing: the sum-up answers from both results.
    let n = 0;
    const working = new MockLanguageModelV4({
      doStream: () => {
        const call = n;
        n += 1;
        const chunks: unknown[] =
          call < 2
            ? [
                { type: "stream-start", warnings: [] },
                {
                  input: JSON.stringify({ q: `step ${call}` }),
                  toolCallId: `call-${call}`,
                  toolName: "look",
                  type: "tool-call",
                },
                {
                  finishReason: { raw: undefined, unified: "tool-calls" },
                  type: "finish",
                  usage,
                },
              ]
            : [
                { type: "stream-start", warnings: [] },
                { id: "t", type: "text-start" },
                { delta: "\n\n", id: "t", type: "text-delta" },
                { id: "t", type: "text-end" },
                {
                  finishReason: { raw: undefined, unified: "stop" },
                  type: "finish",
                  usage,
                },
              ];
        return Promise.resolve({
          stream: convertArrayToReadableStream(chunks as never[]),
        });
      },
    });
    const answering = saying("Итог.");
    await streamAnswer({
      first: streamText({
        model: working,
        prompt: "прибыль Тверской за сентябрь",
        stopWhen: stepCountIs(5),
        tools: {
          look: tool({
            execute: ({ q }) => ({ found: q }),
            inputSchema: z.object({ q: z.string() }),
          }),
        },
      }),
      stopped: () => false,
      sumUp: (work) =>
        streamText({ model: answering, ...sumUpPrompt("", work) }),
      toUI: (stream, options) => toUIMessageStream({ stream, ...options }),
      write: () => {},
    });
    const prompt = JSON.stringify(answering.doStreamCalls[0]?.prompt);
    expect(prompt).toContain("call-0");
    expect(prompt).toContain("call-1");
  });
});
