import { randomBytes } from "node:crypto";

import type { ChatMessage } from "@metobe/contracts/chat";
import type { Db } from "@metobe/db/client";
import { runMigrations } from "@metobe/db/migrate";
import { user } from "@metobe/db/schema/auth";
import { messages } from "@metobe/db/schema/chat";
import { MockLanguageModelV4 } from "ai/test";
import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type * as ChatModule from "./chat";
import type * as CompactModule from "./chat-compact";
import { compactedHistory, transcriptOf } from "./compact-transcript";

vi.mock("server-only", () => ({}));
const { language, slot, record } = vi.hoisted(() => ({
  language: vi.fn(),
  record: vi.fn(),
  slot: vi.fn(),
}));
vi.mock("./ai", () => ({ getLanguageModel: language }));
vi.mock("./model-slots", () => ({ getSlotModel: slot }));
vi.mock("./chat-run", () => ({ recordRun: record }));

const URL = process.env.MEMORY_TEST_DATABASE_URL;
const reply = (text: string, reason: "stop" | "length" = "stop") => ({
  content: [{ text, type: "text" as const }],
  finishReason: { raw: undefined, unified: reason },
  usage: {
    inputTokens: {
      cacheRead: undefined,
      cacheWrite: undefined,
      noCache: 100,
      total: 100,
    },
    outputTokens: { reasoning: undefined, text: 10, total: 10 },
  },
  warnings: [],
});
const words = (role: "user" | "assistant", text: string): ChatMessage => ({
  id: crypto.randomUUID(),
  parts: [{ text, type: "text" }],
  role,
});

const respond = (doGenerate: () => Promise<ReturnType<typeof reply>>) => {
  const model = new MockLanguageModelV4({ doGenerate });
  language.mockResolvedValue(model);
  return model;
};

// Real Postgres and SDK. Only the model and its accounting are local doubles.
describe.skipIf(!URL)("automatic chat compaction", () => {
  let db: Db;
  let chat: typeof ChatModule;
  let service: typeof CompactModule;
  let chatId: string;
  let answerId: string;
  const owner = `compact-${crypto.randomUUID()}`;
  const run = () => ({ chatId, locale: "ru", userId: owner });
  const automatic = () =>
    service.compactChat({ ...run(), automaticFor: answerId });
  beforeAll(async () => {
    process.env.DATABASE_URL = URL;
    process.env.SECRETS_KEY ??= randomBytes(32).toString("base64");
    process.env.BETTER_AUTH_SECRET ??= randomBytes(32).toString("base64");
    process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
    await runMigrations(URL as string);
    const dbModule = await import("./db");
    ({ db } = dbModule.getDb());
    chat = await import("./chat");
    service = await import("./chat-compact");
    await db
      .insert(user)
      .values({ email: `${owner}@example.test`, id: owner, name: owner });
  });
  afterAll(async () => {
    await db?.delete(user).where(eq(user.id, owner));
  });
  beforeEach(async () => {
    vi.clearAllMocks();
    slot.mockResolvedValue({
      contextWindow: 128_000,
      id: crypto.randomUUID(),
      modelId: "test",
      sourceId: crypto.randomUUID(),
    });
    chatId = crypto.randomUUID();
    await chat.createChat({ id: chatId, title: "Test", userId: owner });
    const first = words("assistant", "Доход 123 ₽");
    first.parts.unshift(
      {
        input: { query: "raw query" },
        output: "x".repeat(90_000),
        state: "output-available",
        toolCallId: "c1",
        toolName: "report",
        type: "dynamic-tool",
      },
      {
        input: { questions: [] },
        output: { answers: { period: ["ноябрь"] }, skipped: false },
        state: "output-available",
        toolCallId: "c2",
        type: "tool-ask_user",
      }
    );
    const last = words("assistant", "Ответ на третий вопрос");
    last.metadata = { stepBudget: 100_000, stepTokens: 100_000 };
    answerId = last.id;
    const history = [
      words("user", "Отчёт"),
      first,
      words("user", "Расходы"),
      words("assistant", "45 ₽"),
      words("user", "Прибыль"),
      last,
    ];
    await db
      .insert(messages)
      .values(
        history.map((m, i) => ({ ...m, chatId, createdAt: new Date(1000 + i) }))
      );
  });

  it("sends a single bounded transcript, keeps the last turn and never runs twice", async () => {
    const model = respond(() => Promise.resolve(reply("Итог")));
    const [first, second] = await Promise.all([automatic(), automatic()]);
    expect(first).toMatchObject({
      message: {
        parts: [{ data: { automatic: true, messages: 4 } }],
        role: "system",
      },
      ok: true,
    });
    expect(second).toEqual({ ok: false, reason: "busy" });
    expect(await automatic()).toEqual({ ok: false, reason: "skipped" });
    expect(model.doGenerateCalls).toHaveLength(1);
    const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
    expect(prompt).toContain("ноябрь");
    expect(prompt).toContain("123 ₽");
    expect(prompt).not.toContain("raw query");
    expect(prompt).not.toContain("Прибыль");
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "compact", status: "ok" })
    );
    const saved = await chat.listMessages(chatId);
    expect(saved).toHaveLength(7);
    expect(compactedHistory(saved).rest).toEqual(saved.slice(4, 6));
    expect(transcriptOf(saved)).toMatchObject({
      blocks: ["User:\nПрибыль", "Assistant:\nОтвет на третий вопрос"],
      earlier: "Итог",
    });
  });

  it("discards a late summary when a new message arrives during generation", async () => {
    const next = words("user", "Новый вопрос");
    respond(async () => {
      await chat.saveMessages(chatId, [next]);
      return reply("Устаревший итог");
    });
    expect(await automatic()).toEqual({ ok: false, reason: "skipped" });
    const saved = await chat.listMessages(chatId);
    expect(saved).toHaveLength(7);
    expect(saved.at(-1)?.id).toBe(next.id);
    expect(compactedHistory(saved).earlier).toBeNull();
  });

  it("skips stale, unconfigured or oversized automatic requests without calling a model", async () => {
    expect(
      await service.compactChat({ ...run(), automaticFor: crypto.randomUUID() })
    ).toMatchObject({ reason: "skipped" });
    slot.mockResolvedValueOnce(null);
    expect(await automatic()).toMatchObject({ reason: "skipped" });
    slot.mockResolvedValueOnce({ contextWindow: 40 });
    expect(await automatic()).toMatchObject({ reason: "skipped" });
    expect(language).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it.each([
    ["   ", "stop"],
    ["", "length"],
  ] as const)(
    "never advances history on a failed summary (%s)",
    async (text, reason) => {
      respond(() => Promise.resolve(reply(text, reason)));
      expect(await automatic()).toEqual({ ok: false, reason: "failed" });
      expect(record).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          purpose: "compact",
          status: "error",
          usage: expect.anything(),
        })
      );
      expect(await chat.listMessages(chatId)).toHaveLength(6);
    }
  );

  it("keeps a summary cut off at the limit", async () => {
    respond(() => Promise.resolve(reply("Часть итога", "length")));
    expect(await automatic()).toMatchObject({ ok: true });
    expect(await chat.listMessages(chatId)).toHaveLength(7);
  });

  // A repeated compaction carries the earlier summary over: on production it did not fit in 4000 tokens.
  // A long chat's summary may run to tens of thousands.
  it("leaves room for a summary that has grown over several compactions", async () => {
    language.mockResolvedValue(
      new MockLanguageModelV4({
        doGenerate: ({ maxOutputTokens = 0 }) =>
          Promise.resolve(
            reply("Длинный итог", maxOutputTokens >= 30_000 ? "stop" : "length")
          ),
      })
    );
    expect(await service.compactChat(run())).toMatchObject({ ok: true });
  });

  it("still lets a manual summary include tools and the last answer", async () => {
    const model = respond(() => Promise.resolve(reply("Весь итог")));
    expect(await service.compactChat(run())).toMatchObject({ ok: true });
    const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
    expect(prompt).toContain("raw query");
    expect(prompt).toContain("Прибыль");
    expect(compactedHistory(await chat.listMessages(chatId)).rest).toEqual([]);
  });

  it("allows manual recovery after an overflow left a question without an answer", async () => {
    await chat.deleteMessagesFrom(chatId, answerId);
    const model = respond(() => Promise.resolve(reply("Итог")));
    expect(await automatic()).toMatchObject({ reason: "skipped" });
    expect(await service.compactChat(run())).toMatchObject({ ok: true });
    expect(model.doGenerateCalls).toHaveLength(1);
    expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain(
      "Прибыль"
    );
  });
});
