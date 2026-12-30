import type { ChatMessage } from "@metobe/contracts/chat";
import { chatMessageMetadataSchema } from "@metobe/contracts/chat";
import { overBudget } from "@metobe/core/compact-transcript";
import { validateUIMessages } from "ai";
import { describe, expect, it } from "vitest";

import { fromCompaction, HEAVY_STEP_TOKENS, heavyAnswer } from "./compaction";

const user = (id: string): ChatMessage => ({
  id,
  parts: [{ text: `вопрос ${id}`, type: "text" }],
  role: "user",
});
const answer = (id: string, stepTokens?: number): ChatMessage => ({
  id,
  metadata: stepTokens === undefined ? {} : { stepTokens },
  parts: [{ text: `ответ ${id}`, type: "text" }],
  role: "assistant",
});
const compaction = (id: string, summary: string): ChatMessage => ({
  id,
  parts: [{ data: { messages: 6, summary }, type: "data-compaction" }],
  role: "system",
});

describe("what the model is sent after a compaction", () => {
  it("is the summary first, then what came after it — nothing before", () => {
    const sent = fromCompaction([
      user("q1"),
      answer("a1"),
      compaction("s1", "итог"),
      user("q2"),
    ]);
    expect(sent).toHaveLength(2);
    expect(sent[0]?.role).toBe("user");
    expect(JSON.stringify(sent[0]?.parts)).toContain("итог");
    expect(sent[1]?.id).toBe("q2");
  });

  it("goes from the last of several compactions", () => {
    const sent = fromCompaction([
      compaction("s1", "первый"),
      user("q1"),
      compaction("s2", "второй"),
      user("q2"),
    ]);
    expect(JSON.stringify(sent[0]?.parts)).toContain("второй");
    expect(sent.map((m) => m.id)).toEqual(["summary-s2", "q2"]);
  });

  it("is the history as it is when it was never compacted", () => {
    const history = [user("q1"), answer("a1")];
    expect(fromCompaction(history)).toEqual(history);
  });

  it("keeps the most recent turn behind an automatic marker, even after reloading the chat", async () => {
    const marker: ChatMessage = {
      id: "s1",
      parts: [
        {
          data: { automatic: true, messages: 4, summary: "Итог" },
          type: "data-compaction",
        },
      ],
      role: "system",
    };
    const last = answer("a3", 122_000);
    last.metadata = { ...last.metadata, stepBudget: 100_000 };
    const messages = await validateUIMessages<ChatMessage>({
      messages: [
        user("q1"),
        answer("a1"),
        user("q2"),
        answer("a2"),
        user("q3"),
        last,
        marker,
        user("q4"),
      ],
      metadataSchema: chatMessageMetadataSchema.optional(),
    });
    expect(fromCompaction(messages).map((m) => m.id)).toEqual([
      "summary-s1",
      "q3",
      "a3",
      "q4",
    ]);
  });
});

describe("when the chat offers to compact", () => {
  const heavy = HEAVY_STEP_TOKENS + 1;
  const long = [user("q1"), answer("a1"), user("q2"), answer("a2"), user("q3")];

  it("after a heavy answer in a chat of a few questions — by that answer's id", () => {
    expect(heavyAnswer([...long, answer("a3", heavy)])).toBe("a3");
    expect(overBudget(answer("legacy", 180_000))).toBe(false);
  });

  it("uses the model's own threshold and waits for pending approvals", () => {
    const last = answer("a3");
    last.metadata = { stepBudget: 16_000, stepTokens: 15_999 };
    expect(overBudget(last)).toBe(false);
    expect(heavyAnswer([...long, last])).toBeNull();
    last.metadata.stepTokens = 16_000;
    expect(overBudget(last)).toBe(true);
    expect(heavyAnswer([...long, last])).toBe("a3");
    last.parts.push({
      approval: { id: "approval" },
      input: {},
      state: "approval-requested",
      toolCallId: "c1",
      toolName: "report",
      type: "dynamic-tool",
    });
    last.metadata.stepTokens = 110_000;
    expect(overBudget(last)).toBe(false);
    expect(heavyAnswer([...long, last])).toBeNull();
  });

  it("not after a light answer, nor in a short chat", () => {
    expect(heavyAnswer([...long, answer("a3", 1000)])).toBe(null);
    expect(heavyAnswer([user("q1"), answer("a1", heavy)])).toBe(null);
  });

  it("not right after a compaction, until enough is asked again", () => {
    expect(
      heavyAnswer([
        ...long,
        compaction("s1", "итог"),
        user("q4"),
        answer("a4", heavy),
      ])
    ).toBe(null);
  });
});
