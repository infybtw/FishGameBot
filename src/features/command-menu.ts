import type { BotCommand } from "grammy/types";
import type { Api } from "grammy";
import { log } from "../logger.ts";

const INFO_COMMAND: BotCommand = { command: "info", description: "Информация о боте" };
const CHANGELOG_COMMAND: BotCommand = { command: "changelog", description: "Последние обновления" };

/** Commands that work for anyone inside group chats. */
const PUBLIC_GROUP_COMMANDS: BotCommand[] = [
  { command: "fish", description: "Забросить удочку и поймать рыбу" },
  { command: "net", description: "Забросить или собрать сеть" },
  { command: "event", description: "Текущее и следующее событие" },
  { command: "events", description: "Расписание всех событий" },
  { command: "profile", description: "Инвентарь, удочки и баланс" },
  { command: "fishes", description: "Каталог рыб чата" },
  { command: "fishtop", description: "Топ по стоимости инвентаря" },
  { command: "fishtop_text", description: "Топ по стоимости текстом" },
  { command: "stats", description: "Статистика рыбалки" },
  { command: "trade", description: "Предложить обмен рыбы или денег" },
  { command: "fish_upgrade", description: "Улучшить рыбу до следующей редкости" },
  { command: "collections", description: "Сдавать рыбу в коллекции за бонусы" },
  INFO_COMMAND,
  CHANGELOG_COMMAND,
];

/** Extra commands only the bot owner can run inside group chats. */
const OWNER_GROUP_COMMANDS: BotCommand[] = [
  ...PUBLIC_GROUP_COMMANDS,
  { command: "cd", description: "Активные кулдауны чата" },
  { command: "cdr", description: "Сбросить кулдаун (реплаем)" },
  { command: "cdr_all", description: "Сбросить все кулдауны чата" },
  { command: "cr", description: "Отменить последний улов (реплаем)" },
  { command: "chanceup", description: "Выдать буст шанса (реплаем)" },
  { command: "fakefish", description: "Тестовая карта улова" },
  { command: "aprofile", description: "Профиль игрока (реплаем)" },
  { command: "cclear", description: "Удалить сообщения и команды" },
  { command: "event_stop", description: "Остановить текущее событие" },
  { command: "apanel", description: "Настройки бота" },
];

/** Commands available to every player in the private chat with the bot. */
const PUBLIC_PRIVATE_COMMANDS: BotCommand[] = [
  { command: "fish", description: "Поймать рыбу интерактивным виджетом" },
  INFO_COMMAND,
  CHANGELOG_COMMAND,
];

/** Owner-only catalog maintenance commands, usable anywhere. */
const OWNER_PRIVATE_COMMANDS: BotCommand[] = [
  { command: "fish", description: "Поймать рыбу интерактивным виджетом" },
  { command: "add_new_fish", description: "Добавить рыбу в каталог" },
  { command: "remove_fish", description: "Удалить рыбу из каталога" },
  { command: "import_fish", description: "Импорт каталога из JSON" },
  { command: "export_fish", description: "Экспорт каталога в JSON" },
  { command: "get_fish_list", description: "Показать каталог рыб" },
  { command: "reload_fish_list", description: "Перезагрузить каталог" },
  { command: "setenddate", description: "Дата окончания рыбалки (ДД.ММ.ГГГГ)" },
  { command: "setstartdate", description: "Возобновить рыбалку" },
  { command: "cancel", description: "Отменить активный диалог" },
  { command: "cclear", description: "Удалить сообщения и команды" },
  { command: "apanel", description: "Настройки бота" },
  INFO_COMMAND,
];

/**
 * Publishes command descriptions to Telegram so clients show the "/" menu.
 * Scope layout mirrors runtime permission checks: everyone in groups sees
 * public commands, the owner additionally sees admin commands per known
 * group chat, and private chats list widget fishing plus maintenance.
 */
export async function syncCommandMenu(api: Api, adminUserId: number, groupChatIds: readonly number[]): Promise<void> {
  await api.setMyCommands(PUBLIC_GROUP_COMMANDS, { scope: { type: "all_group_chats" } });
  await api.setMyCommands(PUBLIC_PRIVATE_COMMANDS, { scope: { type: "all_private_chats" } });
  await api.setMyCommands(OWNER_PRIVATE_COMMANDS, { scope: { type: "chat", chat_id: adminUserId } });

  let ownerMenus = 0;
  for (const chatId of groupChatIds) {
    try {
      await api.setMyCommands(OWNER_GROUP_COMMANDS, {
        scope: { type: "chat_member", chat_id: chatId, user_id: adminUserId },
      });
      ownerMenus += 1;
    } catch (err) {
      // The bot may have left this chat; the per-chat owner menu is optional.
      log.warn({ err, chatId }, "Owner command menu skipped for chat");
    }
  }
  log.info({ chats: groupChatIds.length, ownerMenus }, "Command menus updated");
}
