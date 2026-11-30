import { expect, test } from "bun:test";
import { deflateSync } from "node:zlib";
import type { InventoryFishRow, SaleResult } from "../../db/index.ts";
import type { CaughtFish } from "./generator.ts";
import {
  MAX_WIDGET_COMPRESSED_BYTES,
  MAX_WIDGET_DATA_BYTES,
  MAX_WIDGET_HTML_BYTES,
  buildCatchWidgetHtml,
  catchWidgetState,
  handleCatchWidgetQuery,
  parseCatchWidgetRequest,
  type CatchWidgetApi,
  type CatchWidgetRepo,
} from "./widget.ts";

const FISH: CaughtFish = {
  name: "Кит <b>",
  rarity: "Радужная",
  point: 6,
  sizeCm: 123,
  weightG: 25_500,
  price: 1_234.5,
  modifier: { id: "shiny", name: "Блестящая", rarity: "Редкий", sizeMultiplier: 1.1, priceMultiplier: 1.2, weight: 1 },
  catcherFirstName: "Игрок",
};

const INVENTORY_FISH: InventoryFishRow = {
  id: 42,
  name: FISH.name,
  rarity: FISH.rarity,
  point: FISH.point,
  sizeCm: FISH.sizeCm,
  weightG: FISH.weightG,
  price: FISH.price,
  fishModifierId: "shiny",
  fishModifierName: "Блестящая",
  fishModifierRarity: "Редкий",
};

function createApi(editThrows = false): {
  api: CatchWidgetApi;
  answers: Array<{ widget_query_id: string; data?: string }>;
  edits: Array<{ chat_id: number; message_id: number; chat_data: string }>;
} {
  const answers: Array<{ widget_query_id: string; data?: string }> = [];
  const edits: Array<{ chat_id: number; message_id: number; chat_data: string }> = [];
  return {
    answers,
    edits,
    api: {
      async answerWidgetQuery(payload) {
        answers.push(payload);
        return true;
      },
      async editMessageWidgetData(payload) {
        if (editThrows) throw new Error("message is not modified");
        edits.push(payload);
        return true;
      },
    },
  };
}

function createRepo(overrides: Partial<CatchWidgetRepo> = {}): CatchWidgetRepo & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async sellFish(userId, chatId, fishId) {
      calls.push(`sell:${userId}:${chatId}:${fishId}`);
      return { status: "sold", count: 1, total: 123.45 };
    },
    async getAvailableCatch(userId, chatId, fishId) {
      calls.push(`get:${userId}:${chatId}:${fishId}`);
      return { ...INVENTORY_FISH, id: fishId };
    },
    async getFisher(userId, chatId) {
      calls.push(`fisher:${userId}:${chatId}`);
      return { userId, chatId, firstName: "Игрок", balance: 200 };
    },
    ...overrides,
  };
}

test("catch widget HTML fits Telegram's byte limits and escapes fish text", () => {
  const html = buildCatchWidgetHtml(FISH, 42);

  expect(html).not.toContain("\u0000");
  expect(html).toContain("Кит &lt;b&gt;");
  expect(html).not.toContain("Кит <b>");
  expect(html).toContain('id="s"');
  expect(html).toContain('id="k"');
  expect(html).toContain("Продать");
  expect(html).toContain("Оставить");
  expect(html).toContain("chatDataChanged");
  expect(html).toContain("TelegramWidget");
  expect(Buffer.byteLength(html, "utf8")).toBeLessThanOrEqual(MAX_WIDGET_HTML_BYTES);
  expect(deflateSync(html, { level: 9 }).length).toBeLessThanOrEqual(MAX_WIDGET_COMPRESSED_BYTES);
});

test("catch widget state and request payloads stay small and validated", () => {
  const sold = catchWidgetState(9, "sold", 123.45, 200);
  expect(JSON.parse(sold)).toEqual({ o: 9, s: "sold", t: 123.45, b: 200 });
  expect(Buffer.byteLength(sold, "utf8")).toBeLessThanOrEqual(MAX_WIDGET_DATA_BYTES);

  expect(parseCatchWidgetRequest("sell:42")).toEqual({ action: "sell", fishId: 42 });
  expect(parseCatchWidgetRequest("keep:7")).toEqual({ action: "keep", fishId: 7 });
  expect(parseCatchWidgetRequest("sell:0")).toBeNull();
  expect(parseCatchWidgetRequest("sell:abc")).toBeNull();
  expect(parseCatchWidgetRequest("sell:42x")).toBeNull();
  expect(parseCatchWidgetRequest("drop:42")).toBeNull();
  expect(parseCatchWidgetRequest("sell:")).toBeNull();
  expect(parseCatchWidgetRequest("sell:9007199254740992")).toBeNull();
});

test("selling from a widget updates the state and answers with the new balance", async () => {
  const repo = createRepo();
  const { api, answers, edits } = createApi();

  await handleCatchWidgetQuery(
    { id: "q1", from: { id: 9 }, chat: { id: 7 }, message_id: 5, data: "sell:42" },
    repo,
    api,
  );

  expect(repo.calls).toEqual(["sell:9:7:42", "fisher:9:7"]);
  expect(edits).toHaveLength(1);
  expect(edits[0]).toEqual({ chat_id: 7, message_id: 5, chat_data: '{"o":9,"s":"sold","t":123.45,"b":200}' });
  expect(answers).toHaveLength(1);
  expect(JSON.parse(answers[0]!.data!)).toEqual({ ok: true, s: "sold", t: 123.45, b: 200 });
});

test("keeping a fish sets the kept state without touching the balance", async () => {
  const repo = createRepo();
  const { api, answers, edits } = createApi();

  await handleCatchWidgetQuery(
    { id: "q2", from: { id: 9 }, chat: { id: 7 }, message_id: 5, data: "keep:42" },
    repo,
    api,
  );

  expect(repo.calls).toEqual(["get:9:7:42"]);
  expect(edits[0]!.chat_data).toBe('{"o":9,"s":"kept"}');
  expect(JSON.parse(answers[0]!.data!)).toEqual({ ok: true, s: "kept" });
});

test("stale and malformed widget taps do not change the stored state", async () => {
  const repo = createRepo({
    async sellFish() {
      return { status: "not_available" } satisfies SaleResult;
    },
  });
  const { api, answers, edits } = createApi();

  await handleCatchWidgetQuery(
    { id: "q3", from: { id: 9 }, chat: { id: 7 }, message_id: 5, data: "sell:42" },
    repo,
    api,
  );
  await handleCatchWidgetQuery(
    { id: "q4", from: { id: 9 }, chat: { id: 7 }, message_id: 5, data: "sell:0" },
    repo,
    api,
  );

  expect(edits).toEqual([]);
  expect(answers.map((answer) => JSON.parse(answer.data!))).toEqual([
    { ok: false, e: "gone" },
    { ok: false, e: "stale" },
  ]);
});

test("a widget tap is still answered when the state edit reports no change", async () => {
  const repo = createRepo();
  const { api, answers, edits } = createApi(true);

  await handleCatchWidgetQuery(
    { id: "q5", from: { id: 9 }, chat: { id: 7 }, message_id: 5, data: "keep:42" },
    repo,
    api,
  );

  expect(edits).toEqual([]);
  expect(JSON.parse(answers[0]!.data!)).toEqual({ ok: true, s: "kept" });
});

test("a sell for a fish owned by someone else is rejected by the repo", async () => {
  const repo = createRepo({
    async sellFish(userId, chatId, fishId) {
      expect({ userId, chatId, fishId }).toEqual({ userId: 99, chatId: 7, fishId: 42 });
      return { status: "not_available" } satisfies SaleResult;
    },
  });
  const { api, answers, edits } = createApi();

  await handleCatchWidgetQuery(
    { id: "q6", from: { id: 99 }, chat: { id: 7 }, message_id: 5, data: "sell:42" },
    repo,
    api,
  );

  expect(edits).toEqual([]);
  expect(JSON.parse(answers[0]!.data!)).toEqual({ ok: false, e: "gone" });
});
