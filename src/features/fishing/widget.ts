import type { Api, Bot } from "grammy";
import type { Message } from "grammy/types";
import type { BotContext } from "../../bot.ts";
import type { Repo } from "../../db/index.ts";
import { log } from "../../logger.ts";
import { escapeHtml, formatRubles, round2 } from "../../lib/format.ts";
import type { CaughtFish } from "./generator.ts";
import { catchWidgetCaption } from "./messages.ts";
import type { TimeEvent } from "./time-events.ts";

/** Telegram refuses widgets larger than 32 KiB of UTF-8 HTML. */
export const MAX_WIDGET_HTML_BYTES = 32_768;
/** Telegram refuses widgets that take more than 4 KiB after zlib level 9. */
export const MAX_WIDGET_COMPRESSED_BYTES = 4_096;
/** Chat data is capped at 1 KiB; this state uses only the owner and the outcome. */
export const MAX_WIDGET_DATA_BYTES = 1_024;

const RARITY_COLORS: Readonly<Record<number, string>> = {
  1: "#8a9aa8",
  2: "#4a9eff",
  3: "#b06bff",
  4: "#ff9f43",
  5: "#ff5c7a",
  6: "#ffb84d",
};

export type CatchWidgetStatus = "new" | "sold" | "kept" | "gone";

/** Compact chat state: owner, status, sold total and resulting balance. */
type CatchWidgetState = {
  o: number;
  s: CatchWidgetStatus;
  t?: number;
  b?: number;
};

export type CatchWidgetRequest = { action: "sell" | "keep"; fishId: number };

export type CatchWidgetQuery = {
  id: string;
  from: { id: number };
  chat?: { id: number };
  message_id?: number;
  data: string;
};

type SendWidgetPayload = {
  chat_id: number;
  html: string;
  caption?: string;
  parse_mode?: string;
  chat_data?: string;
  allow_queries?: boolean;
};

type WidgetApiPayload = {
  chat_id: number;
  message_id: number;
  chat_data: string;
};

/** The Bot API 10.4 widget methods are not part of grammY 1.46's types yet. */
export type RawWidgetApi = {
  sendWidget(payload: SendWidgetPayload): Promise<Message>;
  answerWidgetQuery(payload: { widget_query_id: string; data?: string }): Promise<boolean>;
  editMessageWidgetData(payload: WidgetApiPayload): Promise<boolean>;
};

export function rawWidgetApi(api: Api): RawWidgetApi {
  return api.raw as unknown as RawWidgetApi;
}

function widgetState(ownerUserId: number, status: CatchWidgetStatus, total?: number, balance?: number): string {
  const state: CatchWidgetState = { o: ownerUserId, s: status };
  if (total !== undefined) state.t = round2(total);
  if (balance !== undefined) state.b = round2(balance);
  return JSON.stringify(state);
}

/** Parses one of the two request payloads; all other widget data is ignored. */
export function parseCatchWidgetRequest(data: string): CatchWidgetRequest | null {
  const match = /^(sell|keep):([1-9]\d*)$/.exec(data);
  if (match === null) return null;
  const fishId = Number(match[2]);
  if (!Number.isSafeInteger(fishId)) return null;
  return { action: match[1] as "sell" | "keep", fishId };
}

function fishMarkup(fish: CaughtFish): string {
  const point = Number.isInteger(fish.point) && fish.point >= 1 && fish.point <= 6 ? fish.point : 1;
  const fill = point === 6 ? "url(#rb)" : "currentColor";
  const color = RARITY_COLORS[point] ?? RARITY_COLORS[1]!;
  const rainbow =
    point === 6
      ? '<linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#ff5c7a"/><stop offset=".35" stop-color="#ffb84d"/><stop offset=".65" stop-color="#5ce08c"/><stop offset="1" stop-color="#4ac7ff"/></linearGradient>'
      : "";
  return (
    `<div class="fish" style="color:${color}">` +
    `<svg viewBox="0 0 64 34" aria-hidden="true">` +
    `<defs>${rainbow}</defs>` +
    `<ellipse cx="26" cy="17" rx="18" ry="9" fill="${fill}"/>` +
    `<path d="M42 17 L54 9 L54 25 Z" fill="${fill}"/>` +
    `<circle class="eye" cx="17" cy="14" r="1.8"/>` +
    `<path class="gill" d="M21 11 Q25 17 21 23"/>` +
    `</svg></div>`
  );
}

/**
 * A self-contained catch scene: a short cast/bite/jump animation, the catch
 * details, and two buttons that ask the bot to sell or keep the fish.
 */
export function buildCatchWidgetHtml(fish: CaughtFish, fishId: number): string {
  const point = Number.isInteger(fish.point) && fish.point >= 1 && fish.point <= 6 ? fish.point : 1;
  const modifier =
    fish.modifier === null
      ? ""
      : `<div class="mod">✨ ${escapeHtml(fish.modifier.name)} · ${escapeHtml(fish.modifier.rarity)}</div>`;
  const price = formatRubles(fish.price);
  return `<!doctype html>
<html lang="ru"><head><style>
*{box-sizing:border-box}html,body{margin:0}
body{font:var(--tg-text-font-size)/var(--tg-text-line-height) system-ui,sans-serif;color:var(--tg-theme-text-color)}
.card{padding:10px 12px 12px}
.pond{position:relative;height:150px;border-radius:14px;overflow:hidden;background:linear-gradient(180deg,var(--tg-theme-secondary-bg-color),var(--tg-theme-bg-color))}
.water{position:absolute;left:0;right:0;top:92px;bottom:0;background:var(--tg-theme-link-color);opacity:.16;border-top:1px solid var(--tg-theme-link-color)}
.rod{position:absolute;left:14px;top:16px;width:184px;height:2px;border-radius:2px;background:var(--tg-theme-hint-color);transform:rotate(20deg);transform-origin:left center}
.line{position:absolute;left:188px;top:80px;width:1px;height:30px;background:var(--tg-theme-hint-color);opacity:.7;transform-origin:top;animation:cast .45s both}
.bob{position:absolute;left:184px;top:106px;width:10px;height:10px;border-radius:50%;background:var(--tg-theme-destructive-text-color);box-shadow:0 0 0 2px var(--tg-theme-bg-color);animation:bite 1.5s cubic-bezier(.2,.8,.3,1) both}
.rip{position:absolute;left:160px;top:122px;width:58px;height:12px;border:2px solid var(--tg-theme-link-color);border-radius:50%;animation:rip 1.1s .85s ease-out 2 both}
.r2{left:154px;top:120px;width:70px;height:14px;animation-delay:1s}
.fish{position:absolute;left:128px;top:114px;width:68px;height:34px;animation:jump 1.1s 1.15s cubic-bezier(.2,.8,.3,1) both}
.fish svg{display:block;width:100%;height:100%}
.eye{fill:var(--tg-theme-bg-color)}.gill{stroke:var(--tg-theme-bg-color);stroke-width:1.4;fill:none}
.splash{position:absolute;width:4px;height:16px;border-radius:2px;background:var(--tg-theme-link-color);animation:spl .55s 1.2s both}
.s1{left:146px;top:98px;transform:rotate(-24deg)}.s2{left:190px;top:98px;transform:rotate(24deg)}.s3{left:168px;top:94px}
.hint{position:absolute;left:12px;top:10px;font-size:.8em;color:var(--tg-theme-hint-color);font-weight:600}
.details{display:flex;flex-direction:column;gap:5px;margin-top:9px;animation:rise .45s 1.55s both}
.name{font-size:1.3em;font-weight:700;line-height:1.15}
.meta{display:flex;align-items:center;gap:8px;font-size:.9em;color:var(--tg-theme-hint-color)}
.badge{padding:2px 8px;border-radius:99px;background:var(--tg-theme-secondary-bg-color);color:var(--tg-theme-text-color);font-weight:600;font-size:.85em}
.b6{background:linear-gradient(90deg,#ff5c7a,#ffb84d,#5ce08c,#4ac7ff,#b06bff);color:#fff}
.mod{font-size:.9em;color:var(--tg-theme-accent-text-color)}
.price{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding-top:7px;border-top:1px solid var(--tg-theme-section-separator-color)}
.price span{font-size:.85em;color:var(--tg-theme-hint-color)}
.price b{font-size:1.15em;font-variant-numeric:tabular-nums}
.act{display:flex;gap:8px;margin-top:10px}
.act button{font:inherit;border:0;border-radius:12px;padding:11px 10px;touch-action:none;cursor:pointer}
.act button:active{transform:scale(.98)}.act button:disabled{opacity:.55}
#s{flex:2;background:var(--tg-theme-button-color);color:var(--tg-theme-button-text-color);font-weight:700}
#k{flex:1;background:var(--tg-theme-secondary-bg-color);color:var(--tg-theme-text-color);font-weight:600}
.res{margin-top:9px;padding:10px 12px;border-radius:12px;background:var(--tg-theme-secondary-bg-color);font-weight:600}
.res small{display:block;margin-top:2px;font-size:.82em;font-weight:400;color:var(--tg-theme-hint-color)}
.hide{display:none}
@keyframes cast{0%{transform:scaleY(0)}100%{transform:scaleY(1)}}
@keyframes bite{0%{transform:translateY(-70px)}45%{transform:translateY(0)}58%{transform:translateY(-7px)}70%{transform:translateY(2px)}82%{transform:translateY(-4px)}100%{transform:translateY(2px)}}
@keyframes rip{0%{transform:scale(.15);border-width:3px}100%{transform:scale(1.5);border-width:0}}
@keyframes jump{0%{transform:translateY(30px)}45%{transform:translateY(-26px)}75%{transform:translateY(-8px)}100%{transform:translateY(0)}}
@keyframes spl{0%{transform:translateY(14px) scaleY(.2)}100%{transform:translateY(-6px)}}
@keyframes rise{0%{transform:translateY(12px)}100%{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head><body><div class="card">
<div class="pond">
<div class="water"></div><div class="rod"></div><div class="line"></div><div class="bob"></div>
<div class="rip"></div><div class="rip r2"></div>
${fishMarkup(fish)}
<div class="splash s1"></div><div class="splash s2"></div><div class="splash s3"></div>
<div class="hint" id="h">Заброс…</div>
</div>
<div class="details">
<div class="name">${escapeHtml(fish.name)}</div>
<div class="meta"><span class="badge${point === 6 ? " b6" : ""}">${escapeHtml(fish.rarity)}</span><span>${round2(fish.weightG / 1000)} кг · ${fish.sizeCm} см</span></div>
${modifier}
<div class="price"><span>Цена</span><b>${price}</b></div>
</div>
<div class="act" id="a"><button id="s">💰 Продать · ${price}</button><button id="k">🎒 Оставить</button></div>
<div class="res hide" id="r"></div>
</div>
<script>(function(){
var W=window.TelegramWidget,D=document,a=D.getElementById('a'),r=D.getElementById('r'),s=D.getElementById('s'),k=D.getElementById('k'),id=${JSON.stringify(fishId)};
function money(n){return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n||0)+' ₽';}
function state(){try{return JSON.parse((W&&W.chatData)||'{}');}catch(e){return{};}}
function show(t,sub){r.className='res';r.textContent=t;if(sub){var e=D.createElement('small');e.textContent=sub;r.appendChild(e);}}
function render(){var d=state(),st=d.s||'new';if(st==='new'&&d.o&&W&&W.viewer&&W.viewer.id!==d.o)st='foreign';if(st==='new'){a.className='act';s.className='';s.disabled=false;k.className='';k.disabled=false;r.className='res hide';return;}if(st==='kept'){a.className='act';s.className='';s.disabled=false;k.className='hide';show('🎒 Оставлено в инвентаре','Можно продать позже этой же кнопкой');return;}a.className='act hide';if(st==='sold')show('✅ Продано за '+money(d.t),'Баланс: '+money(d.b));else if(st==='foreign')show('Это чужой улов','Продать его может только владелец');else show('⌛ Рыба уже недоступна','Возможно, её продали или обменяли');}
function ask(kind,btn){if(!W||!W.request)return;btn.disabled=true;show(kind==='sell'?'Продаём…':'Оставляем…');try{W.HapticFeedback.impactOccurred('light');}catch(e){}W.request(kind+':'+id).then(function(ans){var d=null;try{d=JSON.parse(ans.result);}catch(e){}if(d&&d.ok){if(d.s==='sold'){a.className='act hide';show('✅ Продано за '+money(d.t),'Баланс: '+money(d.b));}else{a.className='act';s.className='';s.disabled=false;k.className='hide';show('🎒 Оставлено в инвентаре','Можно продать позже этой же кнопкой');}}else if(d&&d.e==='gone'){a.className='act hide';show('⌛ Рыба уже недоступна','Возможно, её продали или обменяли');}else{btn.disabled=false;show('Не получилось','Попробуйте ещё раз');}},function(e){btn.disabled=false;show('Ошибка',e&&e.code==='TIMEOUT'?'Бот не ответил, попробуйте ещё раз':'Попробуйте ещё раз');});}
s.addEventListener('click',function(){ask('sell',s);});k.addEventListener('click',function(){ask('keep',k);});
if(W){if(W.onEvent)W.onEvent('chatDataChanged',render);if(W.ready)W.ready();}render();
setTimeout(function(){var h=D.getElementById('h');if(h&&(state().s||'new')==='new')h.textContent='Поклёвка!';},1100);
})();</script></body></html>`;
}

export function catchWidgetState(ownerUserId: number, status: CatchWidgetStatus, total?: number, balance?: number): string {
  return widgetState(ownerUserId, status, total, balance);
}

export async function sendCatchWidget(
  api: Api,
  chatId: number,
  fish: CaughtFish,
  fishId: number,
  ownerUserId: number,
  options: { activeEvent?: TimeEvent | null; extraText?: string | null } = {},
): Promise<Message> {
  return rawWidgetApi(api).sendWidget({
    chat_id: chatId,
    html: buildCatchWidgetHtml(fish, fishId),
    caption: catchWidgetCaption(fish, options.activeEvent ?? null, options.extraText ?? null),
    parse_mode: "HTML",
    chat_data: catchWidgetState(ownerUserId, "new"),
    allow_queries: true,
  });
}

export type CatchWidgetRepo = Pick<Repo, "sellFish" | "getAvailableCatch" | "getFisher">;

export type CatchWidgetApi = {
  answerWidgetQuery(payload: { widget_query_id: string; data?: string }): Promise<unknown>;
  editMessageWidgetData(payload: WidgetApiPayload): Promise<unknown>;
};

function answerData(payload: Record<string, unknown>): string {
  return JSON.stringify(payload);
}

async function setWidgetState(
  api: CatchWidgetApi,
  chatId: number,
  messageId: number,
  ownerUserId: number,
  status: CatchWidgetStatus,
  total?: number,
  balance?: number,
): Promise<void> {
  try {
    await api.editMessageWidgetData({
      chat_id: chatId,
      message_id: messageId,
      chat_data: catchWidgetState(ownerUserId, status, total, balance),
    });
  } catch (err) {
    // A repeated tap can produce "message is not modified"; the widget still
    // gets the answer, and the previous state already describes the outcome.
    if (!/message is not modified/i.test(String(err))) {
      log.warn({ err, chatId, messageId, status }, "Failed to edit catch widget state");
    }
  }
}

/**
 * Handles a widget tap. The payload is untrusted: the action is parsed, and
 * ownership is enforced by the repo using the authenticated sender id.
 */
export async function handleCatchWidgetQuery(
  query: CatchWidgetQuery,
  repo: CatchWidgetRepo,
  api: CatchWidgetApi,
): Promise<void> {
  const request = parseCatchWidgetRequest(query.data);
  const chatId = query.chat?.id;
  const messageId = query.message_id;
  if (request === null || chatId === undefined || messageId === undefined) {
    await api.answerWidgetQuery({ widget_query_id: query.id, data: answerData({ ok: false, e: "stale" }) });
    return;
  }

  const userId = query.from.id;
  try {
    if (request.action === "keep") {
      const fish = await repo.getAvailableCatch(userId, chatId, request.fishId);
      if (fish === null) {
        await api.answerWidgetQuery({ widget_query_id: query.id, data: answerData({ ok: false, e: "gone" }) });
        return;
      }
      await setWidgetState(api, chatId, messageId, userId, "kept");
      log.info({ userId, chatId, fishId: request.fishId, messageId }, "Catch kept from widget");
      await api.answerWidgetQuery({ widget_query_id: query.id, data: answerData({ ok: true, s: "kept" }) });
      return;
    }

    const result = await repo.sellFish(userId, chatId, request.fishId);
    if (result.status !== "sold") {
      await api.answerWidgetQuery({ widget_query_id: query.id, data: answerData({ ok: false, e: "gone" }) });
      return;
    }
    const fisher = await repo.getFisher(userId, chatId);
    const balance = fisher?.balance ?? 0;
    await setWidgetState(api, chatId, messageId, userId, "sold", result.total, balance);
    log.info({ userId, chatId, fishId: request.fishId, total: result.total, balance, messageId }, "Catch sold from widget");
    await api.answerWidgetQuery({
      widget_query_id: query.id,
      data: answerData({ ok: true, s: "sold", t: round2(result.total), b: round2(balance) }),
    });
  } catch (err) {
    log.error({ err, userId, chatId, messageId }, "Catch widget query failed");
    try {
      await api.answerWidgetQuery({ widget_query_id: query.id, data: answerData({ ok: false, e: "error" }) });
    } catch (answerErr) {
      log.warn({ err: answerErr, userId, chatId, messageId }, "Failed to answer catch widget query");
    }
  }
}

type UpdateWithWidgetQuery = { widget_query?: CatchWidgetQuery };

/** Widget requests arrive as their own update type, unknown to grammY 1.46. */
export function registerCatchWidgetQueries(bot: Bot<BotContext>, repo: Repo): void {
  bot.use(async (ctx, next) => {
    const query = (ctx.update as unknown as UpdateWithWidgetQuery).widget_query;
    if (query === undefined) {
      await next();
      return;
    }
    const raw = rawWidgetApi(ctx.api);
    await handleCatchWidgetQuery(query, repo, {
      answerWidgetQuery: (payload) => raw.answerWidgetQuery(payload),
      editMessageWidgetData: (payload) => raw.editMessageWidgetData(payload),
    });
  });
}
