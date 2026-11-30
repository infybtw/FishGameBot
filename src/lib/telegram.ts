import { GrammyError } from "grammy";

/**
 * Telegram 400 descriptions that mean the chat itself is gone or unusable.
 * Retrying the same message can never succeed, so callers may stop scheduling it.
 */
const GONE_CHAT_DESCRIPTIONS = [
  "chat not found",
  "chat_id is empty",
  "peer_id_invalid",
  "group chat was upgraded to a supergroup chat",
];

/**
 * Returns Telegram's error text when delivery to this chat is permanently
 * impossible (deleted chat, bot blocked or kicked, deactivated user), otherwise
 * null. Transient failures such as rate limits and network errors return null.
 */
export function permanentDeliveryError(err: unknown): string | null {
  if (!(err instanceof GrammyError)) return null;
  // 403 covers blocked bots, kicked bots, deactivated users, and missing rights.
  if (err.error_code === 403) return err.description;
  if (err.error_code !== 400) return null;
  const description = err.description.toLowerCase();
  return GONE_CHAT_DESCRIPTIONS.some((known) => description.includes(known)) ? err.description : null;
}
