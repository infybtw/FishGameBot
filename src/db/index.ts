import { SQL } from "bun";

import { round2 } from "../lib/format.ts";

export type FishTemplateRow = { id: number; name: string; rarity: string; point: number };
export type FishTemplateInsert = { name: string; rarity: string; point: number };
export type FisherRow = { userId: number; chatId: number; firstName: string; balance: number };
/** A started cooldown: when it began and how long it lasts, in seconds. */
export type CooldownEntry = { lastCatchTime: number; delaySeconds: number };
export type CooldownRow = { userId: number; firstName: string; lastCatchTime: number; delaySeconds: number };
/** The last time event announced to the chats, keyed by event id and start. */
export type TimeEventAnnouncement = { eventId: string; startedAt: number };
/** A manually stopped event occurrence, keyed by event id and start. */
export type TimeEventStop = { eventId: string; startedAt: number };
export type TopFisherRow = { firstName: string; total: number };
/** Modifier columns stored alongside a catch; null for unmodified fish. */
export type FishModifierFields = {
  fishModifierId: string | null;
  fishModifierName: string | null;
  fishModifierRarity: string | null;
};
export type CatchInsert = {
  username: string;
  userId: number;
  chatId: number;
  fishName: string;
  rarity: string;
  point: number;
  sizeCm: number;
  weightG: number;
  price: number;
} & FishModifierFields;
/** The most recent available catch spent by /cr. */
export type DeletedCatch = { fishName: string; rarity: string; point: number; price: number } & FishModifierFields;
export type InventoryFishRow = {
  id: number;
  name: string;
  rarity: string;
  point: number;
  sizeCm: number;
  weightG: number;
  price: number;
} & FishModifierFields;
export type InventoryPage = {
  fishes: InventoryFishRow[];
  page: number;
  totalCount: number;
  totalValue: number;
};
export type RarityInventorySummary = { point: number; count: number; total: number };
export type RaritySalePreview = { count: number; total: number; maxFishId: number };
export type RodPurchaseSpec = {
  rodId: string;
  prerequisite: string | null;
  price: number;
  recipe: readonly { point: number; count: number }[];
};
export type SaleResult = { status: "sold"; count: number; total: number } | { status: "not_available" };
export type PurchaseResult =
  | { status: "purchased"; balance: number }
  | { status: "already_owned" }
  | { status: "missing_prerequisite"; rodId: string }
  | { status: "insufficient_balance"; required: number; available: number }
  | { status: "insufficient_fish"; point: number; required: number; available: number };
export type EquipResult = { status: "equipped" } | { status: "not_owned" };
export type RodCaseBalance = { caseId: string; quantity: number };
export type BuyRodCaseResult = { status: "purchased"; balance: number; quantity: number } | { status: "insufficient_balance"; required: number; available: number };
export type OpenRodCaseResult = { status: "opened"; rodId: string; duplicate: boolean; compensation: number; quantity: number } | { status: "no_case" };
export type RodReforgeResult =
  | { status: "reforged"; source: UpgradeFishSource; modifierId: string }
  | { status: "not_available" }
  | { status: "not_owned" };
export type FishingNetRow = {
  userId: number;
  chatId: number;
  firstName: string;
  castAt: number;
  readyNotifiedAt: number | null;
};
export type CommandOutputMode = "normal" | "personal" | "off";

export type FishingNetCollectResult =
  | { status: "collected"; castAt: number }
  | { status: "not_cast" }
  | { status: "not_ready"; castAt: number };

export type TradeStatus = "pending" | "accepted" | "declined" | "unavailable";
/** Display details of a catch involved in a trade. */
export type TradeFishDetails = { id: number; name: string; rarity: string; point: number; price: number } &
  FishModifierFields;
/** What the initiator gives: one specific catch, or a positive money amount. */
export type TradeOffer = { kind: "fish"; fish: TradeFishDetails } | { kind: "money"; amount: number };
export type TradeOfferInput = { kind: "fish"; offeredFishId: number } | { kind: "money"; amount: number };
export type TradeInsert = {
  chatId: number;
  initiatorUserId: number;
  initiatorFirstName: string;
  targetUserId: number;
  targetFirstName: string;
  offer: TradeOfferInput;
  requestedFishId: number;
};
export type TradeRow = {
  id: number;
  chatId: number;
  initiatorUserId: number;
  initiatorFirstName: string;
  targetUserId: number;
  targetFirstName: string;
  offer: TradeOffer;
  requestedFish: TradeFishDetails | null;
  status: TradeStatus;
};
/** One available catch name and how many specimens the player owns. */
export type CatchNameCount = { name: string; count: number };
/** A completed fish collection, stored permanently per user and chat. */
export type CollectionDepositInput = {
  userId: number;
  chatId: number;
  collectionId: string;
  /** Every required fish with the number of available catches to consume. */
  required: readonly { name: string; count: number }[];
};
export type CollectionDepositResult =
  | { status: "completed"; deposited: readonly string[] }
  | { status: "already_completed" }
  | { status: "missing"; missing: readonly string[] }
  | { status: "unavailable" };
export type CreateTradeResult = { status: "created"; trade: TradeRow } | { status: "stale" };
export type DeclineTradeResult = { status: "declined" } | { status: "not_target" } | { status: "unavailable" };
export type AcceptTradeResult = { status: "accepted" } | { status: "not_target" } | { status: "unavailable" };

/** The catch being upgraded, as locked inside the transaction. */
export type UpgradeFishSource = { id: number; name: string; rarity: string; point: number };
/** A fully rolled upgrade result: template plus generated size, weight, and price. */
export type UpgradedFishDraft = { name: string; rarity: string; point: number; sizeCm: number; weightG: number; price: number };
/** Fish templates grouped by rarity point (index `point - 1`), mirroring the in-memory catalog. */
export type UpgradeFishCatalog = ReadonlyArray<ReadonlyArray<{ name: string; rarity: string; point: number }>>;
export type UpgradeFishInput = {
  userId: number;
  chatId: number;
  fishId: number;
  /** Stored as the new catch's username. */
  firstName: string;
  catalog: UpgradeFishCatalog;
  /** Success chance in percent for a source point, or null when that point cannot be upgraded. */
  chanceForPoint: (sourcePoint: number) => number | null;
  /** Pure roll for a chance in percent; called once per attempt inside the transaction. */
  roll: (chancePercent: number) => boolean;
  /** Builds the replacement catch for the target point; called once on success. */
  buildCatch: (targetPoint: number) => UpgradedFishDraft;
};
export type UpgradeFishResult =
  | { status: "upgraded"; chance: number; source: UpgradeFishSource; created: UpgradedFishDraft }
  | { status: "failed"; chance: number; source: UpgradeFishSource }
  | { status: "not_available" }
  | { status: "max_rarity"; source: UpgradeFishSource }
  | { status: "target_rarity_missing"; source: UpgradeFishSource };

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS fishes (
  fish_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  fish_name TEXT NOT NULL,
  fish_rarity TEXT NOT NULL,
  fish_rarity_point INTEGER NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS fishers (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  user_first_name TEXT NOT NULL,
  user_balance DOUBLE PRECISION NOT NULL DEFAULT 0,
  equipped_rod_id TEXT NOT NULL DEFAULT 'basic',
  PRIMARY KEY (user_id, chat_id)
)`,
  `ALTER TABLE fishers ADD COLUMN IF NOT EXISTS equipped_rod_id TEXT NOT NULL DEFAULT 'basic'`,
  `CREATE TABLE IF NOT EXISTS caught_fishes (
  id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL,
  user_id BIGINT NOT NULL,
  fish_name TEXT NOT NULL,
  fish_weight DOUBLE PRECISION NOT NULL,
  fish_size DOUBLE PRECISION NOT NULL,
  fish_rarity TEXT NOT NULL,
  fish_rarity_point INTEGER NOT NULL,
  fish_price DOUBLE PRECISION NOT NULL,
  chat_id BIGINT NOT NULL,
  inventory_state TEXT NOT NULL DEFAULT 'available',
  CONSTRAINT caught_fishes_inventory_state_check CHECK (inventory_state IN ('available', 'sold', 'spent', 'removed'))
)`,
  `ALTER TABLE caught_fishes ADD COLUMN IF NOT EXISTS inventory_state TEXT NOT NULL DEFAULT 'sold'`,
  `ALTER TABLE caught_fishes ALTER COLUMN inventory_state SET DEFAULT 'available'`,
  `ALTER TABLE caught_fishes DROP CONSTRAINT IF EXISTS caught_fishes_inventory_state_check`,
  `ALTER TABLE caught_fishes ADD CONSTRAINT caught_fishes_inventory_state_check
    CHECK (inventory_state IN ('available', 'sold', 'spent', 'removed'))`,
  `CREATE INDEX IF NOT EXISTS caught_fishes_inventory_lookup_idx
    ON caught_fishes (user_id, chat_id, inventory_state, fish_rarity_point, id)`,
  // Modifier data is denormalized onto each catch so already caught fish keep
  // their displayed values when the in-code catalog gets rebalanced.
  `ALTER TABLE caught_fishes ADD COLUMN IF NOT EXISTS fish_modifier_id TEXT`,
  `ALTER TABLE caught_fishes ADD COLUMN IF NOT EXISTS fish_modifier_name TEXT`,
  `ALTER TABLE caught_fishes ADD COLUMN IF NOT EXISTS fish_modifier_rarity TEXT`,
  `CREATE TABLE IF NOT EXISTS fisher_rods (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  rod_id TEXT NOT NULL,
  PRIMARY KEY (user_id, chat_id, rod_id),
  FOREIGN KEY (user_id, chat_id) REFERENCES fishers(user_id, chat_id) ON DELETE CASCADE
)`,
  `CREATE TABLE IF NOT EXISTS catch_time (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  last_catch_time DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (user_id, chat_id)
)`,
  `CREATE TABLE IF NOT EXISTS chance_up (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  PRIMARY KEY (user_id, chat_id)
)`,
  `CREATE TABLE IF NOT EXISTS fishing_nets (
  user_id BIGINT NOT NULL,
  chat_id BIGINT NOT NULL,
  user_first_name TEXT NOT NULL,
  cast_at DOUBLE PRECISION NOT NULL,
  ready_notified_at DOUBLE PRECISION,
  PRIMARY KEY (user_id, chat_id)
)`,
  `CREATE TABLE IF NOT EXISTS trades (
  id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  chat_id BIGINT NOT NULL,
  initiator_user_id BIGINT NOT NULL,
  initiator_first_name TEXT NOT NULL,
  target_user_id BIGINT NOT NULL,
  target_first_name TEXT NOT NULL,
  offered_fish_id BIGINT,
  offered_money DOUBLE PRECISION,
  requested_fish_id BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  CONSTRAINT trades_status_check CHECK (status IN ('pending', 'accepted', 'declined', 'unavailable')),
  CONSTRAINT trades_offer_check CHECK (
    (offered_fish_id IS NOT NULL AND offered_money IS NULL)
    OR (offered_fish_id IS NULL AND offered_money IS NOT NULL AND offered_money > 0)
  )
)`,
  `CREATE INDEX IF NOT EXISTS trades_chat_idx ON trades (chat_id, status, id)`,
  `CREATE TABLE IF NOT EXISTS bot_messages (
    chat_id BIGINT NOT NULL,
    message_id INTEGER NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    PRIMARY KEY (chat_id, message_id)
  )`,
  `CREATE TABLE IF NOT EXISTS fisher_rod_cases (
   user_id BIGINT NOT NULL,
   chat_id BIGINT NOT NULL,
   case_id TEXT NOT NULL,
   quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
   PRIMARY KEY (user_id, chat_id, case_id),
   FOREIGN KEY (user_id, chat_id) REFERENCES fishers(user_id, chat_id) ON DELETE CASCADE
  )`,
  `ALTER TABLE bot_messages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS bot_messages_active_cleanup_idx
    ON bot_messages (chat_id, sent_at DESC, message_id DESC) WHERE deleted_at IS NULL`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
    chat_id BIGINT NOT NULL,
    message_id INTEGER NOT NULL,
    sender_user_id BIGINT,
    is_bot BOOLEAN NOT NULL DEFAULT FALSE,
    is_command BOOLEAN NOT NULL DEFAULT FALSE,
    message_text TEXT,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    PRIMARY KEY (chat_id, message_id)
  )`,
  `ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS sender_user_id BIGINT`,
  `ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS message_text TEXT`,
  `CREATE INDEX IF NOT EXISTS chat_messages_active_cleanup_idx
    ON chat_messages (chat_id, sent_at DESC, message_id DESC)
    WHERE deleted_at IS NULL AND (is_bot OR is_command)`,
  // Preserve messages recorded before the chat-wide journal was introduced.
  `INSERT INTO chat_messages (chat_id, message_id, is_bot, is_command, sent_at, deleted_at)
    SELECT chat_id, message_id, TRUE, FALSE, sent_at, deleted_at FROM bot_messages
    ON CONFLICT (chat_id, message_id) DO NOTHING`,
  // Cooldowns started before delay tracking get CATCH_DELAY substituted on read.
  `ALTER TABLE catch_time ADD COLUMN IF NOT EXISTS delay_seconds INTEGER`,
  `CREATE TABLE IF NOT EXISTS time_event_announcements (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    event_id TEXT NOT NULL,
    started_at DOUBLE PRECISION NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS time_event_stops (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    event_id TEXT NOT NULL,
    started_at DOUBLE PRECISION NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS disabled_time_events (
    event_id TEXT PRIMARY KEY
  )`,
  `CREATE TABLE IF NOT EXISTS command_output_settings (
    command TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('normal', 'personal', 'off'))
  )`,
  // Completed collections are permanent per user and chat; handing in a
  // collection spends the deposited catches, so progress lives in this table.
  `CREATE TABLE IF NOT EXISTS fisher_collections (
    user_id BIGINT NOT NULL,
    chat_id BIGINT NOT NULL,
    collection_id TEXT NOT NULL,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, chat_id, collection_id),
    FOREIGN KEY (user_id, chat_id) REFERENCES fishers(user_id, chat_id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS fisher_rod_reforges (
    user_id BIGINT NOT NULL,
    chat_id BIGINT NOT NULL,
    rod_id TEXT NOT NULL,
    modifier_id TEXT NOT NULL,
    PRIMARY KEY (user_id, chat_id, rod_id),
    FOREIGN KEY (user_id, chat_id) REFERENCES fishers(user_id, chat_id) ON DELETE CASCADE
  )`,
  // Global fishing season schedule: a single row holds the optional last day
  // of fishing as an ISO `YYYY-MM-DD` date (NULL means fishing is ongoing).
  `CREATE TABLE IF NOT EXISTS fishing_schedule (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    end_date TEXT
  )`,
];

export function createSql(databaseUrl: string): SQL {
  return new SQL(databaseUrl);
}

export async function migrateSchema(sql: SQL): Promise<void> {
  for (const statement of SCHEMA_STATEMENTS) {
    await sql.unsafe(statement);
  }
}

/**
 * Postgres BIGINT surfaces as number, string, or BigInt depending on the
 * driver; coerce every integer column through this so the repo API is stable.
 */
function asNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value);
}

function firstNumber(rows: Array<Record<string, unknown>>, column: string): number {
  const row = rows[0];
  return row === undefined ? 0 : asNumber(row[column]);
}

/** Reads the nullable modifier columns; supports the trade join aliases. */
function modifierFields(row: Record<string, unknown>, prefix = ""): FishModifierFields {
  const read = (suffix: string): string | null => {
    const value = row[`${prefix}${suffix}`];
    return value === null || value === undefined ? null : String(value);
  };
  return {
    fishModifierId: read("fish_modifier_id"),
    fishModifierName: read("fish_modifier_name"),
    fishModifierRarity: read("fish_modifier_rarity"),
  };
}

function toFishingNetRow(row: Record<string, unknown>): FishingNetRow {
  return {
    userId: asNumber(row.user_id),
    chatId: asNumber(row.chat_id),
    firstName: String(row.user_first_name),
    castAt: asNumber(row.cast_at),
    readyNotifiedAt: row.ready_notified_at === null ? null : asNumber(row.ready_notified_at),
  };
}

function toTradeRow(row: Record<string, unknown>): TradeRow {
  const offeredFishId = row.offered_fish_id === null ? null : asNumber(row.offered_fish_id);
  const offer: TradeOffer =
    offeredFishId === null
      ? { kind: "money", amount: asNumber(row.offered_money) }
      : {
          kind: "fish",
          fish: {
            id: offeredFishId,
            name: String(row.o_fish_name),
            rarity: String(row.o_fish_rarity),
            point: asNumber(row.o_fish_rarity_point),
            price: asNumber(row.o_fish_price),
            ...modifierFields(row, "o_"),
          },
        };
  const requestedFish: TradeFishDetails | null =
    row.r_id === null
      ? null
      : {
          id: asNumber(row.r_id),
          name: String(row.r_fish_name),
          rarity: String(row.r_fish_rarity),
          point: asNumber(row.r_fish_rarity_point),
          price: asNumber(row.r_fish_price),
          ...modifierFields(row, "r_"),
        };
  return {
    id: asNumber(row.id),
    chatId: asNumber(row.chat_id),
    initiatorUserId: asNumber(row.initiator_user_id),
    initiatorFirstName: String(row.initiator_first_name),
    targetUserId: asNumber(row.target_user_id),
    targetFirstName: String(row.target_first_name),
    offer,
    requestedFish,
    status: String(row.status) as TradeStatus,
  };
}

export type Repo = {
  ensureFisher(userId: number, chatId: number, firstName: string): Promise<void>;
  recordCatch(catch_: CatchInsert): Promise<number>;
  deleteLastCatch(userId: number, chatId: number): Promise<DeletedCatch | null>;
  getCatchTime(userId: number, chatId: number, defaultDelaySeconds: number): Promise<CooldownEntry | null>;
  upsertCatchTime(userId: number, chatId: number, unixSeconds: number, delaySeconds: number): Promise<void>;
  deleteCatchTime(userId: number, chatId: number): Promise<void>;
  deleteCatchTimes(chatId: number): Promise<number>;
  listChatIds(): Promise<number[]>;
  listCatchTimes(chatId: number, defaultDelaySeconds: number): Promise<CooldownRow[]>;
  getTimeEventAnnouncement(): Promise<TimeEventAnnouncement | null>;
  setTimeEventAnnouncement(eventId: string, startedAt: number): Promise<void>;
  getTimeEventStop(): Promise<TimeEventStop | null>;
  setTimeEventStop(eventId: string, startedAt: number): Promise<void>;
  listDisabledTimeEventIds(): Promise<string[]>;
  setTimeEventDisabled(eventId: string, disabled: boolean): Promise<void>;
  getCommandOutputMode(command: string): Promise<CommandOutputMode>;
  setCommandOutputMode(command: string, mode: CommandOutputMode): Promise<void>;
  getFishingEndDate(): Promise<string | null>;
  setFishingEndDate(endDate: string | null): Promise<void>;
  grantChanceUp(userId: number, chatId: number): Promise<void>;
  hasChanceUp(userId: number, chatId: number): Promise<boolean>;
  consumeChanceUp(userId: number, chatId: number): Promise<boolean>;
  getFisher(userId: number, chatId: number): Promise<FisherRow | null>;
  multiplyBalance(userId: number, chatId: number, multiplier: number): Promise<number>;
  getInventoryPage(userId: number, chatId: number, page: number, pageSize: number): Promise<InventoryPage>;
  getInventoryFish(userId: number, chatId: number, fishId: number): Promise<InventoryFishRow | null>;
  getAvailableCatch(userId: number, chatId: number, fishId: number): Promise<InventoryFishRow | null>;
  getRarityInventory(userId: number, chatId: number): Promise<RarityInventorySummary[]>;
  getRaritySalePreview(userId: number, chatId: number, point: number): Promise<RaritySalePreview | null>;
  sellFish(userId: number, chatId: number, fishId: number): Promise<SaleResult>;
  removeInventoryFish(userId: number, chatId: number, fishId: number): Promise<boolean>;
  sellRarity(userId: number, chatId: number, point: number, maxFishId: number): Promise<SaleResult>;
  purchaseRod(userId: number, chatId: number, spec: RodPurchaseSpec): Promise<PurchaseResult>;
  listPurchasedRodIds(userId: number, chatId: number): Promise<string[]>;
  removePurchasedRod(userId: number, chatId: number, rodId: string): Promise<boolean>;
  grantPurchasedRod(userId: number, chatId: number, rodId: string): Promise<boolean>;
  getEquippedRodId(userId: number, chatId: number): Promise<string | null>;
  equipRod(userId: number, chatId: number, rodId: string): Promise<EquipResult>;
  listRodCaseBalances(userId: number, chatId: number): Promise<RodCaseBalance[]>;
  buyRodCase(userId: number, chatId: number, caseId: string, price: number): Promise<BuyRodCaseResult>;
  openRodCase(userId: number, chatId: number, caseId: string, rodId: string, duplicateCompensation: number): Promise<OpenRodCaseResult>;
  getRodReforgeId(userId: number, chatId: number, rodId: string): Promise<string | null>;
  reforgeRod(userId: number, chatId: number, rodId: string, fishId: number, rollModifierId: (point: number) => string | null): Promise<RodReforgeResult>;
  listTemplates(): Promise<FishTemplateRow[]>;
  replaceAllTemplates(templates: FishTemplateInsert[]): Promise<number>;
  getTopFishers(chatId: number, limit?: number): Promise<TopFisherRow[]>;
  sumUserFishPrice(userId: number, chatId: number): Promise<number>;
  countUserFishes(userId: number, chatId: number): Promise<number>;
  countUserFishesByRarity(userId: number, chatId: number, point: number): Promise<number>;
  insertTemplate(name: string, rarity: string, point: number): Promise<number>;
  deleteTemplate(id: number): Promise<void>;
  loadAllTemplates(): Promise<FishTemplateInsert[]>;
  getFishingNet(userId: number, chatId: number): Promise<FishingNetRow | null>;
  castFishingNet(userId: number, chatId: number, firstName: string, castAt: number): Promise<number>;
  collectFishingNet(userId: number, chatId: number, now: number, catches: CatchInsert[]): Promise<FishingNetCollectResult>;
  listReadyUnnotifiedFishingNets(now: number): Promise<FishingNetRow[]>;
  createTrade(insert: TradeInsert): Promise<CreateTradeResult>;
  getTrade(id: number): Promise<TradeRow | null>;
  declineTrade(id: number, targetUserId: number, chatId: number): Promise<DeclineTradeResult>;
  acceptTrade(id: number, targetUserId: number, chatId: number): Promise<AcceptTradeResult>;
  upgradeFish(input: UpgradeFishInput): Promise<UpgradeFishResult>;
  listCompletedCollectionIds(userId: number, chatId: number): Promise<string[]>;
  getAvailableCatchCounts(userId: number, chatId: number): Promise<CatchNameCount[]>;
  depositCollection(input: CollectionDepositInput): Promise<CollectionDepositResult>;
  markFishingNetReadyNotified(userId: number, chatId: number, notifiedAt: number): Promise<void>;
  trackChatMessage(
    chatId: number,
    messageId: number,
    senderUserId: number | null,
    isBot: boolean,
    isCommand: boolean,
    messageText: string | null,
  ): Promise<void>;
  listRecentClearableMessageIds(chatId: number, limit?: number): Promise<number[]>;
  markChatMessageDeleted(chatId: number, messageId: number): Promise<void>;
};

export function createRepo(sql: SQL): Repo {
  return {
    async ensureFisher(userId, chatId, firstName): Promise<void> {
      await sql`INSERT INTO fishers (user_id, chat_id, user_first_name, user_balance)
        VALUES (${userId}, ${chatId}, ${firstName}, 0)
        ON CONFLICT DO NOTHING`;
    },
    async recordCatch(catch_): Promise<number> {
      const rows = (await sql`INSERT INTO caught_fishes
        (username, user_id, fish_name, fish_weight, fish_size, fish_rarity, fish_rarity_point, fish_price, chat_id, inventory_state, fish_modifier_id, fish_modifier_name, fish_modifier_rarity)
        VALUES (${catch_.username}, ${catch_.userId}, ${catch_.fishName}, ${catch_.weightG}, ${catch_.sizeCm},
        ${catch_.rarity}, ${catch_.point}, ${catch_.price}, ${catch_.chatId}, 'available',
        ${catch_.fishModifierId}, ${catch_.fishModifierName}, ${catch_.fishModifierRarity})
        RETURNING id`) as Array<Record<string, unknown>>;
      return asNumber(rows[0]!.id);
    },
    async deleteLastCatch(userId, chatId): Promise<DeletedCatch | null> {
      return sql.begin(async (tx) => {
        const rows = (await tx`UPDATE caught_fishes SET inventory_state = 'removed'
          WHERE id = (SELECT id FROM caught_fishes
            WHERE user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'
            ORDER BY id DESC LIMIT 1 FOR UPDATE)
          RETURNING fish_name, fish_rarity, fish_rarity_point, fish_price, fish_modifier_id, fish_modifier_name, fish_modifier_rarity`) as Array<
          Record<string, unknown>
        >;
        const row = rows[0];
        if (row === undefined) return null;
        return {
          fishName: String(row.fish_name),
          rarity: String(row.fish_rarity),
          point: asNumber(row.fish_rarity_point),
          price: asNumber(row.fish_price),
          ...modifierFields(row),
        };
      });
    },
    async getCatchTime(userId, chatId, defaultDelaySeconds): Promise<CooldownEntry | null> {
      const rows = (await sql`SELECT last_catch_time, COALESCE(delay_seconds, ${defaultDelaySeconds}) AS delay_seconds
        FROM catch_time
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      const row = rows[0];
      return row === undefined ? null : { lastCatchTime: asNumber(row.last_catch_time), delaySeconds: asNumber(row.delay_seconds) };
    },
    async upsertCatchTime(userId, chatId, unixSeconds, delaySeconds): Promise<void> {
      await sql`INSERT INTO catch_time (user_id, chat_id, last_catch_time, delay_seconds)
        VALUES (${userId}, ${chatId}, ${unixSeconds}, ${delaySeconds})
        ON CONFLICT (user_id, chat_id) DO UPDATE SET
          last_catch_time = EXCLUDED.last_catch_time,
          delay_seconds = EXCLUDED.delay_seconds`;
    },
    async deleteCatchTime(userId: number, chatId: number): Promise<void> {
      await sql`DELETE FROM catch_time WHERE user_id = ${userId} AND chat_id = ${chatId}`;
    },
    async multiplyBalance(userId, chatId, multiplier): Promise<number> {
      const rows = (await sql`UPDATE fishers SET user_balance = user_balance * ${multiplier}
        WHERE user_id = ${userId} AND chat_id = ${chatId}
        RETURNING user_balance`) as Array<Record<string, unknown>>;
      return firstNumber(rows, "user_balance");
    },
    async deleteCatchTimes(chatId: number): Promise<number> {
      const rows = (await sql`DELETE FROM catch_time WHERE chat_id = ${chatId} RETURNING user_id`) as unknown[];
      return rows.length;
    },
    async listChatIds(): Promise<number[]> {
      const rows = (await sql`SELECT DISTINCT chat_id FROM fishers`) as Array<Record<string, unknown>>;
      return rows.map((row) => asNumber(row.chat_id));
    },
    async listCatchTimes(chatId: number, defaultDelaySeconds: number): Promise<CooldownRow[]> {
      const rows = (await sql`SELECT c.user_id, c.last_catch_time,
          COALESCE(c.delay_seconds, ${defaultDelaySeconds}) AS delay_seconds, f.user_first_name
        FROM catch_time c
        JOIN fishers f ON f.user_id = c.user_id AND f.chat_id = c.chat_id
        WHERE c.chat_id = ${chatId}
        ORDER BY f.user_first_name, c.user_id`) as Array<Record<string, unknown>>;
      return rows.map((row) => ({
        userId: asNumber(row.user_id),
        firstName: String(row.user_first_name),
        lastCatchTime: asNumber(row.last_catch_time),
        delaySeconds: asNumber(row.delay_seconds),
      }));
    },
    async getTimeEventAnnouncement(): Promise<TimeEventAnnouncement | null> {
      const rows = (await sql`SELECT event_id, started_at FROM time_event_announcements WHERE id = 1`) as Array<
        Record<string, unknown>
      >;
      const row = rows[0];
      return row === undefined ? null : { eventId: String(row.event_id), startedAt: asNumber(row.started_at) };
    },
    async setTimeEventAnnouncement(eventId: string, startedAt: number): Promise<void> {
      await sql`INSERT INTO time_event_announcements (id, event_id, started_at)
        VALUES (1, ${eventId}, ${startedAt})
        ON CONFLICT (id) DO UPDATE SET
          event_id = EXCLUDED.event_id,
          started_at = EXCLUDED.started_at`;
    },
    async getTimeEventStop(): Promise<TimeEventStop | null> {
      const rows = (await sql`SELECT event_id, started_at FROM time_event_stops WHERE id = 1`) as Array<Record<string, unknown>>;
      const row = rows[0];
      return row === undefined ? null : { eventId: String(row.event_id), startedAt: asNumber(row.started_at) };
    },
    async setTimeEventStop(eventId: string, startedAt: number): Promise<void> {
      await sql`INSERT INTO time_event_stops (id, event_id, started_at)
        VALUES (1, ${eventId}, ${startedAt})
        ON CONFLICT (id) DO UPDATE SET
           event_id = EXCLUDED.event_id,
           started_at = EXCLUDED.started_at`;
    },
    async listDisabledTimeEventIds(): Promise<string[]> {
      const rows = (await sql`SELECT event_id FROM disabled_time_events ORDER BY event_id`) as Array<Record<string, unknown>>;
      return rows.map((row) => String(row.event_id));
    },
    async setTimeEventDisabled(eventId: string, disabled: boolean): Promise<void> {
      if (disabled) {
        await sql`INSERT INTO disabled_time_events (event_id) VALUES (${eventId}) ON CONFLICT DO NOTHING`;
      } else {
        await sql`DELETE FROM disabled_time_events WHERE event_id = ${eventId}`;
      }
    },
    async getCommandOutputMode(command): Promise<CommandOutputMode> {
      const rows = (await sql`SELECT mode FROM command_output_settings WHERE command = ${command}`) as Array<Record<string, unknown>>;
      const mode = rows[0]?.mode;
      return mode === "personal" || mode === "off" ? mode : "normal";
    },
    async setCommandOutputMode(command, mode): Promise<void> {
      await sql`INSERT INTO command_output_settings (command, mode) VALUES (${command}, ${mode})
        ON CONFLICT (command) DO UPDATE SET mode = EXCLUDED.mode`;
    },
    async getFishingEndDate(): Promise<string | null> {
      const rows = (await sql`SELECT end_date FROM fishing_schedule WHERE id = 1`) as Array<Record<string, unknown>>;
      const endDate = rows[0]?.end_date;
      return endDate === null || endDate === undefined ? null : String(endDate);
    },
    async setFishingEndDate(endDate): Promise<void> {
      await sql`INSERT INTO fishing_schedule (id, end_date) VALUES (1, ${endDate})
        ON CONFLICT (id) DO UPDATE SET end_date = EXCLUDED.end_date`;
    },
    async grantChanceUp(userId: number, chatId: number): Promise<void> {
      await sql`INSERT INTO chance_up (user_id, chat_id)
        VALUES (${userId}, ${chatId})
        ON CONFLICT (user_id, chat_id) DO NOTHING`;
    },
    async hasChanceUp(userId: number, chatId: number): Promise<boolean> {
      const rows = (await sql`SELECT user_id FROM chance_up
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as unknown[];
      return rows.length > 0;
    },
    async consumeChanceUp(userId: number, chatId: number): Promise<boolean> {
      const rows = (await sql`DELETE FROM chance_up
        WHERE user_id = ${userId} AND chat_id = ${chatId}
        RETURNING user_id`) as unknown[];
      return rows.length > 0;
    },
    async getFisher(userId: number, chatId: number): Promise<FisherRow | null> {
      const rows = (await sql`SELECT user_id, chat_id, user_first_name, user_balance FROM fishers
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      const row = rows[0];
      if (row === undefined) return null;
      return {
        userId: asNumber(row.user_id),
        chatId: asNumber(row.chat_id),
        firstName: String(row.user_first_name),
        balance: asNumber(row.user_balance),
      };
    },
    async getInventoryPage(userId, chatId, page, pageSize): Promise<InventoryPage> {
      const totals = (await sql`SELECT COUNT(*)::int AS count, COALESCE(SUM(fish_price), 0) AS total
        FROM caught_fishes WHERE user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'`) as Array<
        Record<string, unknown>
      >;
      const totalCount = firstNumber(totals, "count");
      const totalValue = firstNumber(totals, "total");
      const lastPage = Math.max(1, Math.ceil(totalCount / pageSize));
      const currentPage = Math.min(Math.max(1, page), lastPage);
      const rows = (await sql`SELECT id, fish_name, fish_rarity, fish_rarity_point, fish_size, fish_weight, fish_price,
          fish_modifier_id, fish_modifier_name, fish_modifier_rarity
        FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'
        ORDER BY id DESC LIMIT ${pageSize} OFFSET ${(currentPage - 1) * pageSize}`) as Array<Record<string, unknown>>;
      return {
        fishes: rows.map((row) => ({
          id: asNumber(row.id),
          name: String(row.fish_name),
          rarity: String(row.fish_rarity),
          point: asNumber(row.fish_rarity_point),
          sizeCm: asNumber(row.fish_size),
          weightG: asNumber(row.fish_weight),
          price: asNumber(row.fish_price),
          ...modifierFields(row),
        })),
        page: currentPage,
        totalCount,
        totalValue,
      };
    },
    async getInventoryFish(userId, chatId, fishId): Promise<InventoryFishRow | null> {
      const rows = (await sql`SELECT id, fish_name, fish_rarity, fish_rarity_point, fish_size, fish_weight, fish_price,
          fish_modifier_id, fish_modifier_name, fish_modifier_rarity
        FROM caught_fishes
        WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'`) as Array<Record<string, unknown>>;
      const row = rows[0];
      if (row === undefined) return null;
      return {
        id: asNumber(row.id), name: String(row.fish_name), rarity: String(row.fish_rarity), point: asNumber(row.fish_rarity_point),
        sizeCm: asNumber(row.fish_size), weightG: asNumber(row.fish_weight), price: asNumber(row.fish_price), ...modifierFields(row),
      };
    },
    async getAvailableCatch(userId, chatId, fishId): Promise<InventoryFishRow | null> {
      const rows = (await sql`SELECT id, fish_name, fish_rarity, fish_rarity_point, fish_size, fish_weight, fish_price,
          fish_modifier_id, fish_modifier_name, fish_modifier_rarity
        FROM caught_fishes
        WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'`) as Array<
        Record<string, unknown>
      >;
      const row = rows[0];
      if (row === undefined) return null;
      return {
        id: asNumber(row.id),
        name: String(row.fish_name),
        rarity: String(row.fish_rarity),
        point: asNumber(row.fish_rarity_point),
        sizeCm: asNumber(row.fish_size),
        weightG: asNumber(row.fish_weight),
        price: asNumber(row.fish_price),
        ...modifierFields(row),
      };
    },
    async getRarityInventory(userId, chatId): Promise<RarityInventorySummary[]> {
      const rows = (await sql`SELECT fish_rarity_point, COUNT(*)::int AS count, COALESCE(SUM(fish_price), 0) AS total
        FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'
        GROUP BY fish_rarity_point ORDER BY fish_rarity_point`) as Array<Record<string, unknown>>;
      return rows.map((row) => ({
        point: asNumber(row.fish_rarity_point),
        count: asNumber(row.count),
        total: asNumber(row.total),
      }));
    },
    async getRaritySalePreview(userId, chatId, point): Promise<RaritySalePreview | null> {
      const rows = (await sql`SELECT COUNT(*)::int AS count, COALESCE(SUM(fish_price), 0) AS total, MAX(id) AS max_fish_id
        FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND fish_rarity_point = ${point}
          AND inventory_state = 'available'`) as Array<Record<string, unknown>>;
      const row = rows[0];
      if (row === undefined || asNumber(row.count) === 0) return null;
      return { count: asNumber(row.count), total: asNumber(row.total), maxFishId: asNumber(row.max_fish_id) };
    },
    async sellFish(userId, chatId, fishId): Promise<SaleResult> {
      return sql.begin(async (tx) => {
        const rows = (await tx`UPDATE caught_fishes SET inventory_state = 'sold'
          WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'
          RETURNING fish_price`) as Array<Record<string, unknown>>;
        const row = rows[0];
        if (row === undefined) return { status: "not_available" };
        const total = asNumber(row.fish_price);
        await tx`UPDATE fishers SET user_balance = user_balance + ${total}
          WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        return { status: "sold", count: 1, total };
      });
    },
    async removeInventoryFish(userId, chatId, fishId): Promise<boolean> {
      const result = await sql`UPDATE caught_fishes SET inventory_state = 'removed'
        WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'`;
      return result.count === 1;
    },
    async getRodReforgeId(userId, chatId, rodId): Promise<string | null> {
      const rows = (await sql`SELECT modifier_id FROM fisher_rod_reforges
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id = ${rodId}`) as Array<Record<string, unknown>>;
      return rows[0] === undefined ? null : String(rows[0].modifier_id);
    },
    async reforgeRod(userId, chatId, rodId, fishId, rollModifierId): Promise<RodReforgeResult> {
      return sql.begin(async (tx) => {
        if (rodId !== "basic") {
          const owned = (await tx`SELECT 1 FROM fisher_rods WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id = ${rodId}`) as unknown[];
          if (owned.length === 0) return { status: "not_owned" };
        }
        const rows = (await tx`SELECT id, fish_name, fish_rarity, fish_rarity_point FROM caught_fishes
          WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available' FOR UPDATE`) as Array<Record<string, unknown>>;
        const fish = rows[0];
        if (fish === undefined) return { status: "not_available" };
        const source = { id: asNumber(fish.id), name: String(fish.fish_name), rarity: String(fish.fish_rarity), point: asNumber(fish.fish_rarity_point) };
        const modifierId = rollModifierId(source.point);
        if (modifierId === null) return { status: "not_available" };
        await tx`UPDATE caught_fishes SET inventory_state = 'spent' WHERE id = ${fishId}`;
        await tx`INSERT INTO fisher_rod_reforges (user_id, chat_id, rod_id, modifier_id)
          VALUES (${userId}, ${chatId}, ${rodId}, ${modifierId})
          ON CONFLICT (user_id, chat_id, rod_id) DO UPDATE SET modifier_id = EXCLUDED.modifier_id`;
        return { status: "reforged", source, modifierId };
      });
    },
    async sellRarity(userId, chatId, point, maxFishId): Promise<SaleResult> {
      return sql.begin(async (tx) => {
        const rows = (await tx`WITH selected AS (
            SELECT id, fish_price FROM caught_fishes
            WHERE user_id = ${userId} AND chat_id = ${chatId} AND fish_rarity_point = ${point}
              AND id <= ${maxFishId} AND inventory_state = 'available'
            FOR UPDATE
          ), sold AS (
            UPDATE caught_fishes AS fish SET inventory_state = 'sold'
            FROM selected WHERE fish.id = selected.id
            RETURNING selected.fish_price
          )
          SELECT COUNT(*)::int AS count, COALESCE(SUM(fish_price), 0) AS total FROM sold`) as Array<Record<string, unknown>>;
        const count = firstNumber(rows, "count");
        if (count === 0) return { status: "not_available" };
        const total = firstNumber(rows, "total");
        await tx`UPDATE fishers SET user_balance = user_balance + ${total}
          WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        return { status: "sold", count, total };
      });
    },
    async purchaseRod(userId, chatId, spec): Promise<PurchaseResult> {
      return sql.begin(async (tx) => {
        const fisherRows = (await tx`SELECT user_balance FROM fishers
          WHERE user_id = ${userId} AND chat_id = ${chatId} FOR UPDATE`) as Array<Record<string, unknown>>;
        const fisher = fisherRows[0];
        if (fisher === undefined) throw new Error("purchaseRod requires an existing fisher");
        if (spec.rodId === "basic") return { status: "already_owned" };
        const owned = (await tx`SELECT 1 FROM fisher_rods
          WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id = ${spec.rodId}`) as Array<Record<string, unknown>>;
        if (owned.length > 0) return { status: "already_owned" };
        if (spec.prerequisite !== null && spec.prerequisite !== "basic") {
          const prerequisite = (await tx`SELECT 1 FROM fisher_rods
            WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id = ${spec.prerequisite}`) as Array<
            Record<string, unknown>
          >;
          if (prerequisite.length === 0) return { status: "missing_prerequisite", rodId: spec.prerequisite };
        }
        const balance = asNumber(fisher.user_balance);
        if (balance < spec.price) return { status: "insufficient_balance", required: spec.price, available: balance };
        const selectedIds: number[] = [];
        for (const requirement of spec.recipe) {
          const catches = (await tx`SELECT id FROM caught_fishes
            WHERE user_id = ${userId} AND chat_id = ${chatId} AND fish_rarity_point = ${requirement.point}
              AND inventory_state = 'available'
            ORDER BY fish_price, id LIMIT ${requirement.count} FOR UPDATE`) as Array<Record<string, unknown>>;
          if (catches.length < requirement.count) {
            return {
              status: "insufficient_fish",
              point: requirement.point,
              required: requirement.count,
              available: catches.length,
            };
          }
          selectedIds.push(...catches.map((catch_) => asNumber(catch_.id)));
        }
        for (const fishId of selectedIds) {
          await tx`UPDATE caught_fishes SET inventory_state = 'spent'
            WHERE id = ${fishId} AND user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'`;
        }
        await tx`UPDATE fishers SET user_balance = user_balance - ${spec.price}, equipped_rod_id = ${spec.rodId}
          WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        await tx`INSERT INTO fisher_rods (user_id, chat_id, rod_id) VALUES (${userId}, ${chatId}, ${spec.rodId})`;
        return { status: "purchased", balance: balance - spec.price };
      });
    },
    async listPurchasedRodIds(userId, chatId): Promise<string[]> {
      const rows = (await sql`SELECT rod_id FROM fisher_rods
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id <> 'basic' ORDER BY rod_id`) as Array<Record<string, unknown>>;
      return rows.map((row) => String(row.rod_id));
    },
    async removePurchasedRod(userId, chatId, rodId): Promise<boolean> {
      if (rodId === "basic") return false;
      return sql.begin(async (tx) => {
        const deleted = await tx`DELETE FROM fisher_rods
          WHERE user_id = ${userId} AND chat_id = ${chatId} AND rod_id = ${rodId}`;
        if (deleted.count === 0) return false;
        await tx`UPDATE fishers SET equipped_rod_id = 'basic'
          WHERE user_id = ${userId} AND chat_id = ${chatId} AND equipped_rod_id = ${rodId}`;
        return true;
      });
    },
    async grantPurchasedRod(userId, chatId, rodId): Promise<boolean> {
      if (rodId === "basic") return false;
      const result = await sql`INSERT INTO fisher_rods (user_id, chat_id, rod_id)
        SELECT ${userId}, ${chatId}, ${rodId}
        WHERE EXISTS (SELECT 1 FROM fishers WHERE user_id = ${userId} AND chat_id = ${chatId})
        ON CONFLICT DO NOTHING`;
      return result.count === 1;
    },
    async getEquippedRodId(userId, chatId): Promise<string | null> {
      const rows = (await sql`SELECT equipped_rod_id FROM fishers
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      const row = rows[0];
      return row === undefined ? null : String(row.equipped_rod_id);
    },
    async equipRod(userId, chatId, rodId): Promise<EquipResult> {
      if (rodId === "basic") {
        const result = await sql`UPDATE fishers SET equipped_rod_id = ${rodId}
          WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        return result.count === 1 ? { status: "equipped" } : { status: "not_owned" };
      }
      const result = await sql`UPDATE fishers SET equipped_rod_id = ${rodId}
        WHERE user_id = ${userId} AND chat_id = ${chatId}
          AND EXISTS (SELECT 1 FROM fisher_rods r WHERE r.user_id = fishers.user_id
            AND r.chat_id = fishers.chat_id AND r.rod_id = ${rodId})`;
      return result.count === 1 ? { status: "equipped" } : { status: "not_owned" };
    },
    async listRodCaseBalances(userId, chatId): Promise<RodCaseBalance[]> {
      const rows = (await sql`SELECT case_id, quantity FROM fisher_rod_cases
        WHERE user_id = ${userId} AND chat_id = ${chatId} ORDER BY case_id`) as Array<Record<string, unknown>>;
      return rows.map((row) => ({ caseId: String(row.case_id), quantity: asNumber(row.quantity) }));
    },
    async buyRodCase(userId, chatId, caseId, price): Promise<BuyRodCaseResult> {
      return sql.begin(async (tx) => {
        const rows = (await tx`SELECT user_balance FROM fishers WHERE user_id = ${userId} AND chat_id = ${chatId} FOR UPDATE`) as Array<Record<string, unknown>>;
        const fisher = rows[0];
        if (fisher === undefined) throw new Error("buyRodCase requires an existing fisher");
        const balance = asNumber(fisher.user_balance);
        if (balance < price) return { status: "insufficient_balance", required: price, available: balance };
        await tx`UPDATE fishers SET user_balance = user_balance - ${price} WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        const cases = (await tx`INSERT INTO fisher_rod_cases (user_id, chat_id, case_id, quantity)
          VALUES (${userId}, ${chatId}, ${caseId}, 1)
          ON CONFLICT (user_id, chat_id, case_id) DO UPDATE SET quantity = fisher_rod_cases.quantity + 1
          RETURNING quantity`) as Array<Record<string, unknown>>;
        return { status: "purchased", balance: balance - price, quantity: asNumber(cases[0]!.quantity) };
      });
    },
    async openRodCase(userId, chatId, caseId, rodId, duplicateCompensation): Promise<OpenRodCaseResult> {
      return sql.begin(async (tx) => {
        const cases = (await tx`UPDATE fisher_rod_cases SET quantity = quantity - 1
          WHERE user_id = ${userId} AND chat_id = ${chatId} AND case_id = ${caseId} AND quantity > 0
          RETURNING quantity`) as Array<Record<string, unknown>>;
        const caseRow = cases[0];
        if (caseRow === undefined) return { status: "no_case" };
        const inserted = await tx`INSERT INTO fisher_rods (user_id, chat_id, rod_id)
          VALUES (${userId}, ${chatId}, ${rodId}) ON CONFLICT DO NOTHING`;
        const duplicate = inserted.count === 0;
        if (duplicate) await tx`UPDATE fishers SET user_balance = user_balance + ${duplicateCompensation}
          WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        return { status: "opened", rodId, duplicate, compensation: duplicate ? duplicateCompensation : 0, quantity: asNumber(caseRow.quantity) };
      });
    },
    async getTopFishers(chatId, limit = 10): Promise<TopFisherRow[]> {
      const rows = (await sql`SELECT f.user_first_name, SUM(c.fish_price) AS total
        FROM fishers f
        JOIN caught_fishes c ON c.user_id = f.user_id AND c.chat_id = f.chat_id
        WHERE f.chat_id = ${chatId} AND c.inventory_state = 'available'
        GROUP BY f.user_id, f.user_first_name
        ORDER BY total DESC
        LIMIT ${limit}`) as Array<Record<string, unknown>>;
      return rows.map((row) => ({ firstName: String(row.user_first_name), total: asNumber(row.total) }));
    },
    async sumUserFishPrice(userId, chatId): Promise<number> {
      const rows = (await sql`SELECT COALESCE(SUM(fish_price), 0) AS total FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      return firstNumber(rows, "total");
    },
    async countUserFishes(userId, chatId): Promise<number> {
      const rows = (await sql`SELECT COUNT(*)::int AS n FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      return firstNumber(rows, "n");
    },
    async countUserFishesByRarity(userId, chatId, point): Promise<number> {
      const rows = (await sql`SELECT COUNT(*)::int AS n FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND fish_rarity_point = ${point}`) as Array<
        Record<string, unknown>
      >;
      return firstNumber(rows, "n");
    },
    async listTemplates(): Promise<FishTemplateRow[]> {
      const rows = (await sql`SELECT fish_id, fish_name, fish_rarity, fish_rarity_point FROM fishes ORDER BY fish_id`) as Array<
        Record<string, unknown>
      >;
      return rows.map((row) => ({
        id: asNumber(row.fish_id),
        name: String(row.fish_name),
        rarity: String(row.fish_rarity),
        point: asNumber(row.fish_rarity_point),
      }));
    },
    async replaceAllTemplates(templates): Promise<number> {
      return sql.begin(async (tx) => {
        await tx`DELETE FROM fishes`;
        for (const template of templates) {
          await tx`INSERT INTO fishes (fish_name, fish_rarity, fish_rarity_point)
            VALUES (${template.name}, ${template.rarity}, ${template.point})`;
        }
        return templates.length;
      });
    },
    async insertTemplate(name, rarity, point): Promise<number> {
      const rows = (await sql`INSERT INTO fishes (fish_name, fish_rarity, fish_rarity_point)
        VALUES (${name}, ${rarity}, ${point}) RETURNING fish_id`) as Array<Record<string, unknown>>;
      const row = rows[0];
      if (row === undefined) throw new Error("INSERT INTO fishes returned no fish_id");
      return asNumber(row.fish_id);
    },
    async deleteTemplate(id): Promise<void> {
      await sql`DELETE FROM fishes WHERE fish_id = ${id}`;
    },
    async loadAllTemplates(): Promise<FishTemplateInsert[]> {
      const rows = (await sql`SELECT fish_name, fish_rarity, fish_rarity_point FROM fishes ORDER BY fish_id`) as Array<
        Record<string, unknown>
      >;
      return rows.map((row) => ({ name: String(row.fish_name), rarity: String(row.fish_rarity), point: asNumber(row.fish_rarity_point) }));
    },
    async getFishingNet(userId, chatId): Promise<FishingNetRow | null> {
      const rows = (await sql`SELECT user_id, chat_id, user_first_name, cast_at, ready_notified_at FROM fishing_nets
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      const row = rows[0];
      return row === undefined ? null : toFishingNetRow(row);
    },
    async castFishingNet(userId, chatId, firstName, castAt): Promise<number> {
      const inserted = await sql`INSERT INTO fishing_nets (user_id, chat_id, user_first_name, cast_at)
        VALUES (${userId}, ${chatId}, ${firstName}, ${castAt})
        ON CONFLICT (user_id, chat_id) DO NOTHING`;
      if (inserted.count === 1) return castAt;
      // Stale duplicate action: keep the original cast time.
      const rows = (await sql`SELECT user_id, user_first_name, cast_at, ready_notified_at FROM fishing_nets
        WHERE user_id = ${userId} AND chat_id = ${chatId}`) as Array<Record<string, unknown>>;
      return firstNumber(rows, "cast_at");
    },
    async collectFishingNet(userId, chatId, now, catches): Promise<FishingNetCollectResult> {
      return sql.begin(async (tx) => {
        const rows = (await tx`SELECT cast_at FROM fishing_nets
          WHERE user_id = ${userId} AND chat_id = ${chatId} FOR UPDATE`) as Array<Record<string, unknown>>;
        const row = rows[0];
        if (row === undefined) return { status: "not_cast" };
        const castAt = asNumber(row.cast_at);
        // NET_DURATION_SECONDS (43_200) is defined in src/features/nets/net.ts;
        // the deadline check stays inside this transaction so a concurrent
        // collection either sees the row locked or finds it already deleted.
        if (castAt + 43_200 > now) return { status: "not_ready", castAt };
        for (const catch_ of catches) {
          await tx`INSERT INTO caught_fishes
            (username, user_id, fish_name, fish_weight, fish_size, fish_rarity, fish_rarity_point, fish_price, chat_id, inventory_state, fish_modifier_id, fish_modifier_name, fish_modifier_rarity)
            VALUES (${catch_.username}, ${catch_.userId}, ${catch_.fishName}, ${catch_.weightG}, ${catch_.sizeCm},
            ${catch_.rarity}, ${catch_.point}, ${catch_.price}, ${catch_.chatId}, 'available',
            ${catch_.fishModifierId}, ${catch_.fishModifierName}, ${catch_.fishModifierRarity})`;
        }
        await tx`DELETE FROM fishing_nets WHERE user_id = ${userId} AND chat_id = ${chatId}`;
        return { status: "collected", castAt };
      });
    },
    async listReadyUnnotifiedFishingNets(now): Promise<FishingNetRow[]> {
      const rows = (await sql`SELECT user_id, chat_id, user_first_name, cast_at, ready_notified_at FROM fishing_nets
        WHERE cast_at + 43_200 <= ${now} AND ready_notified_at IS NULL
        ORDER BY cast_at`) as Array<Record<string, unknown>>;
      return rows.map(toFishingNetRow);
    },
    async markFishingNetReadyNotified(userId, chatId, notifiedAt): Promise<void> {
      await sql`UPDATE fishing_nets SET ready_notified_at = ${notifiedAt}
        WHERE user_id = ${userId} AND chat_id = ${chatId}`;
    },
    async trackChatMessage(chatId, messageId, senderUserId, isBot, isCommand, messageText): Promise<void> {
      await sql`INSERT INTO chat_messages (chat_id, message_id, sender_user_id, is_bot, is_command, message_text)
        VALUES (${chatId}, ${messageId}, ${senderUserId}, ${isBot}, ${isCommand}, ${messageText})
        ON CONFLICT (chat_id, message_id) DO UPDATE SET
          sender_user_id = EXCLUDED.sender_user_id,
          is_bot = EXCLUDED.is_bot,
          is_command = EXCLUDED.is_command,
          message_text = EXCLUDED.message_text`;
    },
    async listRecentClearableMessageIds(chatId, limit): Promise<number[]> {
      const rows = (await (limit === undefined
        ? sql`SELECT message_id FROM chat_messages
          WHERE chat_id = ${chatId} AND deleted_at IS NULL AND (is_bot OR is_command)
            AND sent_at > NOW() - INTERVAL '48 hours'
          ORDER BY sent_at DESC, message_id DESC`
        : sql`SELECT message_id FROM chat_messages
          WHERE chat_id = ${chatId} AND deleted_at IS NULL AND (is_bot OR is_command)
            AND sent_at > NOW() - INTERVAL '48 hours'
          ORDER BY sent_at DESC, message_id DESC LIMIT ${limit}`)) as Array<Record<string, unknown>>;
      return rows.map((row) => asNumber(row.message_id));
    },
    async markChatMessageDeleted(chatId, messageId): Promise<void> {
      await sql`UPDATE chat_messages SET deleted_at = NOW()
        WHERE chat_id = ${chatId} AND message_id = ${messageId} AND deleted_at IS NULL`;
    },
    async createTrade(insert): Promise<CreateTradeResult> {
      return sql.begin(async (tx) => {
        const requestedRows = (await tx`SELECT id, fish_name, fish_rarity, fish_rarity_point, fish_price,
            fish_modifier_id, fish_modifier_name, fish_modifier_rarity FROM caught_fishes
          WHERE id = ${insert.requestedFishId} AND user_id = ${insert.targetUserId} AND chat_id = ${insert.chatId}
            AND inventory_state = 'available'`) as Array<Record<string, unknown>>;
        const requested = requestedRows[0];
        if (requested === undefined) return { status: "stale" };
        let offeredFish: TradeFishDetails | null = null;
        let offeredMoney: number | null = null;
        if (insert.offer.kind === "fish") {
          if (insert.offer.offeredFishId === insert.requestedFishId) return { status: "stale" };
          const offeredRows = (await tx`SELECT id, fish_name, fish_rarity, fish_rarity_point, fish_price,
              fish_modifier_id, fish_modifier_name, fish_modifier_rarity FROM caught_fishes
            WHERE id = ${insert.offer.offeredFishId} AND user_id = ${insert.initiatorUserId} AND chat_id = ${insert.chatId}
              AND inventory_state = 'available'`) as Array<Record<string, unknown>>;
          const offered = offeredRows[0];
          if (offered === undefined) return { status: "stale" };
          offeredFish = {
            id: asNumber(offered.id),
            name: String(offered.fish_name),
            rarity: String(offered.fish_rarity),
            point: asNumber(offered.fish_rarity_point),
            price: asNumber(offered.fish_price),
            ...modifierFields(offered),
          };
        } else {
          if (!Number.isFinite(insert.offer.amount) || insert.offer.amount <= 0) return { status: "stale" };
          offeredMoney = round2(insert.offer.amount);
        }
        const inserted = (await tx`INSERT INTO trades
          (chat_id, initiator_user_id, initiator_first_name, target_user_id, target_first_name, offered_fish_id, offered_money, requested_fish_id, status)
          VALUES (${insert.chatId}, ${insert.initiatorUserId}, ${insert.initiatorFirstName}, ${insert.targetUserId},
          ${insert.targetFirstName}, ${insert.offer.kind === "fish" ? offeredFish!.id : null}, ${offeredMoney},
          ${insert.requestedFishId}, 'pending')
          RETURNING id`) as Array<Record<string, unknown>>;
        return {
          status: "created",
          trade: {
            id: asNumber(inserted[0]!.id),
            chatId: insert.chatId,
            initiatorUserId: insert.initiatorUserId,
            initiatorFirstName: insert.initiatorFirstName,
            targetUserId: insert.targetUserId,
            targetFirstName: insert.targetFirstName,
            offer:
              offeredFish === null
                ? { kind: "money", amount: offeredMoney! }
                : { kind: "fish", fish: offeredFish },
            requestedFish: {
              id: asNumber(requested.id),
              name: String(requested.fish_name),
              rarity: String(requested.fish_rarity),
              point: asNumber(requested.fish_rarity_point),
              price: asNumber(requested.fish_price),
              ...modifierFields(requested),
            },
            status: "pending",
          },
        };
      });
    },
    async getTrade(id): Promise<TradeRow | null> {
      const rows = (await sql`SELECT t.id, t.chat_id, t.initiator_user_id, t.initiator_first_name,
        t.target_user_id, t.target_first_name, t.offered_fish_id, t.offered_money, t.status,
        o.fish_name AS o_fish_name, o.fish_rarity AS o_fish_rarity, o.fish_rarity_point AS o_fish_rarity_point, o.fish_price AS o_fish_price,
        o.fish_modifier_id AS o_fish_modifier_id, o.fish_modifier_name AS o_fish_modifier_name, o.fish_modifier_rarity AS o_fish_modifier_rarity,
        r.id AS r_id, r.fish_name AS r_fish_name, r.fish_rarity AS r_fish_rarity, r.fish_rarity_point AS r_fish_rarity_point, r.fish_price AS r_fish_price,
        r.fish_modifier_id AS r_fish_modifier_id, r.fish_modifier_name AS r_fish_modifier_name, r.fish_modifier_rarity AS r_fish_modifier_rarity
        FROM trades t
        LEFT JOIN caught_fishes o ON o.id = t.offered_fish_id
        LEFT JOIN caught_fishes r ON r.id = t.requested_fish_id
        WHERE t.id = ${id}`) as Array<Record<string, unknown>>;
      const row = rows[0];
      return row === undefined ? null : toTradeRow(row);
    },
    async declineTrade(id, targetUserId, chatId): Promise<DeclineTradeResult> {
      const updated = await sql`UPDATE trades SET status = 'declined'
        WHERE id = ${id} AND target_user_id = ${targetUserId} AND chat_id = ${chatId} AND status = 'pending'`;
      if (updated.count === 1) return { status: "declined" };
      // No mutation happened; classify the stale press for the handler.
      const rows = (await sql`SELECT target_user_id, chat_id FROM trades WHERE id = ${id}`) as Array<
        Record<string, unknown>
      >;
      const row = rows[0];
      if (row === undefined || asNumber(row.chat_id) !== chatId) return { status: "unavailable" };
      return asNumber(row.target_user_id) === targetUserId ? { status: "unavailable" } : { status: "not_target" };
    },
    async acceptTrade(id, targetUserId, chatId): Promise<AcceptTradeResult> {
      return sql.begin(async (tx) => {
        const tradeRows = (await tx`SELECT chat_id, initiator_user_id, initiator_first_name,
          target_user_id, target_first_name, offered_fish_id, offered_money, requested_fish_id, status
          FROM trades WHERE id = ${id} FOR UPDATE`) as Array<Record<string, unknown>>;
        const trade = tradeRows[0];
        if (trade === undefined) return { status: "unavailable" };
        if (asNumber(trade.chat_id) !== chatId || asNumber(trade.target_user_id) !== targetUserId) {
          return { status: "not_target" };
        }
        if (String(trade.status) !== "pending") return { status: "unavailable" };

        const initiatorId = asNumber(trade.initiator_user_id);
        const initiatorName = String(trade.initiator_first_name);
        const targetName = String(trade.target_first_name);
        const requestedFishId = asNumber(trade.requested_fish_id);
        const offeredFishId = trade.offered_fish_id === null ? null : asNumber(trade.offered_fish_id);
        const finalizeUnavailable = async (): Promise<AcceptTradeResult> => {
          // Finalize so replayed presses resolve without re-checking resources.
          await tx`UPDATE trades SET status = 'unavailable' WHERE id = ${id} AND status = 'pending'`;
          return { status: "unavailable" };
        };

        // Lock both fisher rows and the selected catches in deterministic order
        // (user ID, then catch ID) so concurrent transitions cannot deadlock.
        const lowerUserId = Math.min(initiatorId, targetUserId);
        const upperUserId = Math.max(initiatorId, targetUserId);
        const fisherRows = (await tx`SELECT user_id, user_balance FROM fishers
          WHERE chat_id = ${chatId} AND user_id IN (${lowerUserId}, ${upperUserId})
          ORDER BY user_id FOR UPDATE`) as Array<Record<string, unknown>>;
        const balances = new Map(fisherRows.map((row) => [asNumber(row.user_id), asNumber(row.user_balance)]));

        const firstCatchId = offeredFishId === null ? requestedFishId : Math.min(offeredFishId, requestedFishId);
        const secondCatchId = offeredFishId === null ? requestedFishId : Math.max(offeredFishId, requestedFishId);
        const catchRows = (await tx`SELECT id, user_id FROM caught_fishes
          WHERE chat_id = ${chatId} AND id IN (${firstCatchId}, ${secondCatchId}) AND inventory_state = 'available'
          ORDER BY id FOR UPDATE`) as Array<Record<string, unknown>>;
        const owners = new Map(catchRows.map((row) => [asNumber(row.id), asNumber(row.user_id)]));
        if (owners.get(requestedFishId) !== targetUserId) return await finalizeUnavailable();
        if (offeredFishId !== null && owners.get(offeredFishId) !== initiatorId) return await finalizeUnavailable();

        if (offeredFishId === null) {
          const amount = round2(asNumber(trade.offered_money));
          const initiatorBalance = balances.get(initiatorId);
          if (!Number.isFinite(amount) || amount <= 0 || initiatorBalance === undefined || initiatorBalance < amount) {
            return await finalizeUnavailable();
          }
          await tx`UPDATE fishers SET user_balance = user_balance - ${amount}
            WHERE user_id = ${initiatorId} AND chat_id = ${chatId}`;
          await tx`UPDATE fishers SET user_balance = user_balance + ${amount}
            WHERE user_id = ${targetUserId} AND chat_id = ${chatId}`;
        } else {
          await tx`UPDATE caught_fishes SET user_id = ${targetUserId}, username = ${targetName}
            WHERE id = ${offeredFishId}`;
        }
        await tx`UPDATE caught_fishes SET user_id = ${initiatorId}, username = ${initiatorName}
          WHERE id = ${requestedFishId}`;
        await tx`UPDATE trades SET status = 'accepted' WHERE id = ${id}`;
        return { status: "accepted" };
      });
    },
    async upgradeFish(input): Promise<UpgradeFishResult> {
      return sql.begin(async (tx) => {
        // The FOR UPDATE lock serializes concurrent attempts: the second press
        // either waits for this transaction or finds the fish already spent.
        const rows = (await tx`SELECT id, user_id, chat_id, inventory_state, fish_name, fish_rarity, fish_rarity_point
          FROM caught_fishes WHERE id = ${input.fishId} FOR UPDATE`) as Array<Record<string, unknown>>;
        const row = rows[0];
        if (
          row === undefined ||
          asNumber(row.user_id) !== input.userId ||
          asNumber(row.chat_id) !== input.chatId ||
          String(row.inventory_state) !== "available"
        ) {
          return { status: "not_available" };
        }
        const source: UpgradeFishSource = {
          id: asNumber(row.id),
          name: String(row.fish_name),
          rarity: String(row.fish_rarity),
          point: asNumber(row.fish_rarity_point),
        };
        const chance = input.chanceForPoint(source.point);
        if (chance === null) return { status: "max_rarity", source };
        const targetPoint = source.point + 1;
        if ((input.catalog[targetPoint - 1]?.length ?? 0) === 0) return { status: "target_rarity_missing", source };
        // Both outcomes consume the source fish, so the spend happens before the roll.
        await tx`UPDATE caught_fishes SET inventory_state = 'spent'
          WHERE id = ${source.id} AND inventory_state = 'available'`;
        if (!input.roll(chance)) return { status: "failed", chance, source };
        const created = input.buildCatch(targetPoint);
        await tx`INSERT INTO caught_fishes
          (username, user_id, fish_name, fish_weight, fish_size, fish_rarity, fish_rarity_point, fish_price, chat_id, inventory_state)
          VALUES (${input.firstName}, ${input.userId}, ${created.name}, ${created.weightG}, ${created.sizeCm},
          ${created.rarity}, ${created.point}, ${created.price}, ${input.chatId}, 'available')`;
        return { status: "upgraded", chance, source, created };
      });
    },
    async listCompletedCollectionIds(userId, chatId): Promise<string[]> {
      const rows = (await sql`SELECT collection_id FROM fisher_collections
        WHERE user_id = ${userId} AND chat_id = ${chatId} ORDER BY collection_id`) as Array<Record<string, unknown>>;
      return rows.map((row) => String(row.collection_id));
    },
    async getAvailableCatchCounts(userId, chatId): Promise<CatchNameCount[]> {
      const rows = (await sql`SELECT fish_name, COUNT(*)::int AS count FROM caught_fishes
        WHERE user_id = ${userId} AND chat_id = ${chatId} AND inventory_state = 'available'
        GROUP BY fish_name`) as Array<Record<string, unknown>>;
      return rows.map((row) => ({ name: String(row.fish_name), count: asNumber(row.count) }));
    },
    async depositCollection(input): Promise<CollectionDepositResult> {
      return sql.begin(async (tx) => {
        // Lock the fisher so a concurrent deposit in the same chat serializes.
        const fisherRows = (await tx`SELECT 1 FROM fishers
          WHERE user_id = ${input.userId} AND chat_id = ${input.chatId} FOR UPDATE`) as unknown[];
        if (fisherRows.length === 0) return { status: "unavailable" };
        const completedRows = (await tx`SELECT 1 FROM fisher_collections
          WHERE user_id = ${input.userId} AND chat_id = ${input.chatId} AND collection_id = ${input.collectionId}`) as unknown[];
        if (completedRows.length > 0) return { status: "already_completed" };
        if (input.required.length === 0) return { status: "unavailable" };
        const selectedIds: number[] = [];
        const missing: string[] = [];
        for (const requirement of input.required) {
          if (!Number.isSafeInteger(requirement.count) || requirement.count <= 0) return { status: "unavailable" };
          const rows = (await tx`SELECT id FROM caught_fishes
            WHERE user_id = ${input.userId} AND chat_id = ${input.chatId} AND inventory_state = 'available'
              AND fish_name = ${requirement.name}
            ORDER BY fish_price, id LIMIT ${requirement.count} FOR UPDATE`) as Array<Record<string, unknown>>;
          if (rows.length < requirement.count) {
            missing.push(requirement.name);
            continue;
          }
          selectedIds.push(...rows.map((row) => asNumber(row.id)));
        }
        // Atomic all-or-nothing: a single missing fish leaves the inventory untouched.
        if (missing.length > 0) return { status: "missing", missing };
        for (const fishId of selectedIds) {
          await tx`UPDATE caught_fishes SET inventory_state = 'spent'
            WHERE id = ${fishId} AND user_id = ${input.userId} AND chat_id = ${input.chatId} AND inventory_state = 'available'`;
        }
        await tx`INSERT INTO fisher_collections (user_id, chat_id, collection_id)
          VALUES (${input.userId}, ${input.chatId}, ${input.collectionId}) ON CONFLICT DO NOTHING`;
        return { status: "completed", deposited: input.required.map((requirement) => requirement.name) };
      });
    },
  };
}
