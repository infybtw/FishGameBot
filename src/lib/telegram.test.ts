import { describe, expect, test } from "bun:test";
import { GrammyError } from "grammy";
import { permanentDeliveryError } from "./telegram.ts";

function telegramError(errorCode: number, description: string): GrammyError {
  return new GrammyError("Call to 'sendMessage' failed!", { ok: false, error_code: errorCode, description }, "sendMessage", {});
}

describe("permanentDeliveryError", () => {
  test("recognizes chats that no longer exist", () => {
    expect(permanentDeliveryError(telegramError(400, "Bad Request: chat not found"))).toBe("Bad Request: chat not found");
    expect(permanentDeliveryError(telegramError(400, "Bad Request: chat_id is empty"))).toBe("Bad Request: chat_id is empty");
    expect(permanentDeliveryError(telegramError(400, "Bad Request: PEER_ID_INVALID"))).toBe("Bad Request: PEER_ID_INVALID");
  });

  test("recognizes blocked bots and deactivated users", () => {
    expect(permanentDeliveryError(telegramError(403, "Forbidden: bot was blocked by the user"))).not.toBeNull();
    expect(permanentDeliveryError(telegramError(403, "Forbidden: bot was kicked from the group chat"))).not.toBeNull();
    expect(permanentDeliveryError(telegramError(403, "Forbidden: user is deactivated"))).not.toBeNull();
  });

  test("keeps transient and unrelated errors retryable", () => {
    expect(permanentDeliveryError(telegramError(429, "Too Many Requests: retry after 5"))).toBeNull();
    expect(permanentDeliveryError(telegramError(500, "Internal Server Error"))).toBeNull();
    expect(permanentDeliveryError(telegramError(400, "Bad Request: message text is empty"))).toBeNull();
    expect(permanentDeliveryError(new Error("Telegram is down"))).toBeNull();
    expect(permanentDeliveryError("not an error")).toBeNull();
  });
});
