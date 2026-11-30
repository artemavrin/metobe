// Моки P40 «Лицензия и главный узел» (D49, ORGS-PLAN §14, ARCHITECTURE §21). Версии и даты ВЫДУМАНЫ для прототипа.
// Цен Metobe здесь нет (репозиторий публичный): везде «Цена — в счёте». Единственные суммы — лимиты пробной лицензии
// в рублях: их задаёт суперюзер при выдаче, админ клиента может только ужесточить; это не цена. Клиенты, люди и
// адреса — вымышленные. «Сегодня» в прототипе — 2 декабря 2026: декабрьские счета выставлены 25 ноября, срок был 1 декабря.

import { money } from "../_orgs/data";

// `money` нужен только для лимитов пробной лицензии.
export { money };

export const TODAY = "2 декабря 2026";
export const NOW_TIME = "09:12";

/** Дней в декабре и сколько осталось с сегодняшнего (включая его): доплата считается по дням. */
export const DAYS_IN_MONTH = 31;
export const DAYS_LEFT = 30;

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

// ── Сервер клиента ───────────────────────────────────────────────────────────────────────────────────────────────────

export type Role = "owner" | "admin" | "member";

export interface Human {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Включён, ждёт ответа на приглашение или отключён. */
  status: "active" | "invited" | "off";
  /** Когда занял место. */
  since: string;
}

export const HUMANS: Human[] = [
  { email: "anna@primer.example", id: "p1", name: "Анна С.", role: "owner", since: "2 июля 2026", status: "active" },
  { email: "boris@primer.example", id: "p2", name: "Борис К.", role: "admin", since: "2 июля 2026", status: "active" },
  { email: "vera@primer.example", id: "p3", name: "Вера Л.", role: "member", since: "9 июля 2026", status: "active" },
  { email: "gleb@primer.example", id: "p4", name: "Глеб М.", role: "member", since: "21 августа 2026", status: "active" },
  { email: "darya@primer.example", id: "p5", name: "Дарья Н.", role: "member", since: "30 сентября 2026", status: "active" },
  { email: "egor@primer.example", id: "p6", name: "Егор П.", role: "member", since: "3 октября 2026", status: "active" },
  { email: "zhanna@primer.example", id: "i1", name: "—", role: "member", since: "27 ноября 2026", status: "invited" },
  { email: "kirill@primer.example", id: "i2", name: "—", role: "member", since: "1 декабря 2026", status: "invited" },
  { email: "igor@primer.example", id: "p7", name: "Игорь Т.", role: "member", since: "8 ноября 2026", status: "off" },
];

export const ROLE_LABEL: Record<Role, string> = { admin: "Админ", member: "Участник", owner: "Владелец" };

export interface ServerLicense {
  trial: boolean;
  seats: number;
  paidUntil: string;
  updatesUntil: string;
  version: string;
  lastContact: string;
}

export const PAID: ServerLicense = {
  lastContact: `сегодня в ${NOW_TIME}`,
  paidUntil: "31 декабря 2026",
  seats: 10,
  trial: false,
  updatesUntil: "28 ноября 2027",
  version: "0.11.5",
};

export const TRIAL_SERVER: ServerLicense = {
  lastContact: `сегодня в ${NOW_TIME}`,
  paidUntil: "6 декабря 2026",
  seats: 3,
  trial: true,
  updatesUntil: "6 декабря 2026",
  version: "0.11.5",
};

/** Жёсткие лимиты пробной лицензии (выданы суперюзером): расход в деньгах на человека. */
export const TRIAL_LIMITS = { fiveHours: 300, week: 1500 };

export const OFF_REASONS = {
  trial: {
    detail: "Пробная лицензия действовала до 6 декабря 2026. Данные и люди сохранены.",
    hint: "Чтобы продолжить работу, активируйте обычную лицензию кодом активации. Лицензия выдаётся после оплаты счёта.",
    title: "Сервер выключен: пробный период закончился",
  },
  moved: {
    detail: "Новая установка активирована тем же кодом 28 ноября 2026 в 18:20. Прежний сервер лицензии больше не получает.",
    hint: "Чтобы работать на этом сервере, активируйте его кодом заново. Это перенос, он возможен не чаще раза в 30 дней.",
    title: "Сервер выключен: лицензия перенесена на другой сервер",
  },
  revoked: {
    detail: "Поставщик лицензии отозвал лицензию 30 ноября 2026 и выдал клиенту новый код. Прежний код не действует.",
    hint: "Введите новый код, чтобы активировать сервер заново.",
    title: "Сервер выключен: лицензия отозвана",
  },
  unpaid: {
    detail: "Лицензия действовала до 30 ноября 2026. Счёт за декабрь не оплачен, новая лицензия не получена.",
    hint: "Сервер проверяет оплату раз в час: после оплаты он включится сам в течение часа. Чаты и данные вернутся без переустановки.",
    title: "Сервер выключен: не оплачен счёт за декабрь",
  },
} as const;

export type OffWhy = keyof typeof OFF_REASONS;

/** Последний релиз до конца обновлений и вышедший позже. */
/** Обновления продлены: до этой даты идут релизы (экран «Настройки → Обновления», `upd=ok`). */
export const UPDATES_OK_UNTIL = "2 декабря 2027";

export const UPDATES_ENDED = {
  allowed: "0.11.5",
  allowedReleased: "28 октября 2026",
  current: "0.12.0",
  currentReleased: "9 ноября 2026",
  endedAt: "5 ноября 2026",
  renewTo: "2 декабря 2027",
};

// ── Раздел суперюзера: клиенты self-hosted ──────────────────────────────────────────────────────────────────────────

export type InstStatus = "active" | "moved" | "revoked";
export type ClientState = "active" | "trial" | "off-unpaid" | "revoked" | "not-activated" | "move-wait";
export type FlagKind = "silent" | "skew" | "copy" | "owners";

export interface Installation {
  id: string;
  status: InstStatus;
  activatedAt: string;
  lastSeen: string;
  version: string;
  /** Дней без связи. */
  silentDays: number;
  flags: FlagKind[];
  /** Установка ждёт подтверждения переноса. */
  waiting?: boolean;
}

export interface Client {
  id: string;
  name: string;
  billingEmail: string;
  state: ClientState;
  seats: number;
  used: number;
  paidUntil: string | null;
  updatesUntil: string | null;
  installs: Installation[];
  /** Выданные вручную пробные лицензии. */
  trials: { grantedAt: string; until: string; seats: number; limits: string }[];
  /** Пояснение к отметке «частые смены людей на местах». */
  ownerChanges?: string;
  lastCodeAt?: string;
}

export const CLIENTS: Client[] = [
  {
    billingEmail: "buh@primer.example",
    id: "primer",
    installs: [{ activatedAt: "2 июля 2026", flags: [], id: "inst-7f3a21", lastSeen: `сегодня, ${NOW_TIME}`, silentDays: 0, status: "active", version: "0.11.5" }],
    lastCodeAt: "1 июля 2026",
    name: "ООО Пример",
    paidUntil: "31 декабря 2026",
    seats: 10,
    state: "active",
    trials: [],
    updatesUntil: "28 ноября 2027",
    used: 8,
  },
  {
    billingEmail: "buh@obrazets.example",
    id: "obrazets",
    installs: [{ activatedAt: "9 сентября 2026", flags: ["silent"], id: "inst-2b9c10", lastSeen: "25 ноября, 03:48", silentDays: 7, status: "active", version: "0.11.4" }],
    name: "ООО Образец",
    paidUntil: "31 декабря 2026",
    seats: 25,
    state: "active",
    trials: [],
    updatesUntil: "9 сентября 2027",
    used: 19,
  },
  {
    billingEmail: "buh@etalon.example",
    id: "etalon",
    installs: [
      { activatedAt: "15 июня 2026", flags: ["copy", "skew"], id: "inst-c41e08", lastSeen: "вчера, 22:31", silentDays: 1, status: "active", version: "0.11.5" },
      { activatedAt: "3 июня 2026", flags: [], id: "inst-91d0aa", lastSeen: "14 июня, 10:05", silentDays: 171, status: "moved", version: "0.10.9" },
    ],
    name: "АО Эталон",
    paidUntil: "31 декабря 2026",
    seats: 40,
    state: "active",
    trials: [],
    updatesUntil: "15 июня 2027",
    used: 37,
  },
  {
    billingEmail: "info@testov.example",
    id: "testov",
    installs: [{ activatedAt: "29 ноября 2026", flags: [], id: "inst-5e77b3", lastSeen: "сегодня, 03:20", silentDays: 0, status: "active", version: "0.11.5" }],
    name: "ИП Тестов",
    paidUntil: "6 декабря 2026",
    seats: 3,
    state: "trial",
    trials: [{ grantedAt: "29 ноября 2026", limits: "5 часов — 300 ₽, неделя — 1 500 ₽", seats: 3, until: "6 декабря 2026" }],
    updatesUntil: "6 декабря 2026",
    used: 2,
  },
  {
    billingEmail: "buh@maket.example",
    ownerChanges: "Частые смены людей: 11 смен за ноябрь при 3 местах.",
    id: "maket",
    installs: [
      { activatedAt: "20 ноября 2026", flags: ["owners"], id: "inst-aa03f9", lastSeen: "сегодня, 02:55", silentDays: 0, status: "active", version: "0.11.5" },
      { activatedAt: "2 декабря 2026", flags: [], id: "inst-0d18c6", lastSeen: "сегодня, 03:02", silentDays: 0, status: "active", version: "0.11.5", waiting: true },
    ],
    name: "ООО Макет",
    paidUntil: "31 декабря 2026",
    seats: 12,
    state: "move-wait",
    trials: [],
    updatesUntil: "20 августа 2027",
    used: 11,
  },
  {
    billingEmail: "buh@shablon.example",
    id: "shablon",
    installs: [{ activatedAt: "5 мая 2026", flags: [], id: "inst-37c5e2", lastSeen: "1 декабря, 04:10", silentDays: 1, status: "revoked", version: "0.11.3" }],
    lastCodeAt: "30 ноября 2026",
    name: "ООО Шаблон",
    paidUntil: "31 декабря 2026",
    seats: 6,
    state: "revoked",
    trials: [],
    updatesUntil: "5 мая 2027",
    used: 5,
  },
  {
    billingEmail: "buh@osnova.example",
    id: "osnova",
    installs: [{ activatedAt: "8 апреля 2026", flags: [], id: "inst-64a2d7", lastSeen: "сегодня, 04:00", silentDays: 0, status: "active", version: "0.11.5" }],
    name: "ООО Основа",
    paidUntil: "30 ноября 2026",
    seats: 8,
    state: "off-unpaid",
    trials: [],
    updatesUntil: "8 апреля 2027",
    used: 7,
  },
  {
    billingEmail: "buh@zagotovka.example",
    id: "zagotovka",
    installs: [],
    name: "ООО Заготовка",
    paidUntil: null,
    seats: 5,
    state: "not-activated",
    trials: [],
    updatesUntil: null,
    used: 0,
  },
];

export const STATE_LABEL: Record<ClientState, string> = {
  active: "Работает",
  "move-wait": "Перенос ждёт подтверждения",
  "not-activated": "Не активирована",
  "off-unpaid": "Выключена: не оплачено",
  revoked: "Выключена: отозвана",
  trial: "Пробная",
};

/** Короткие подписи для таблицы; полные — в карточке. */
export const STATE_SHORT: Record<ClientState, string> = {
  active: "Работает",
  "move-wait": "Перенос ждёт",
  "not-activated": "Не активирована",
  "off-unpaid": "Не оплачено",
  revoked: "Отозвана",
  trial: "Пробная",
};

export const FLAG_LABEL: Record<FlagKind, string> = {
  copy: "Копия",
  owners: "Частые смены",
  silent: "Молчит",
  skew: "Часы",
};

export const FLAG_TITLE: Record<FlagKind, string> = {
  copy: "Похоже на копию",
  owners: "Частые смены людей на местах",
  silent: "Установка молчит",
  skew: "Расхождение часов",
};

export const FLAG_TEXT = (c: Client, i: Installation): Record<FlagKind, string> => ({
  copy: "Похоже на копию: два сервера с одним id. Блокировки нет, решает суперюзер: выдать новый код (прежний перестанет действовать) или оставить как есть.",
  owners: `${c.ownerChanges ?? "Частые смены владельца."} Порог — в среднем больше 3 смен на место за месяц.`,
  silent: `Установка молчит с ${i.lastSeen.split(",")[0]}: ${i.silentDays} ${plural(i.silentDays, "день", "дня", "дней")} без связи.`,
  skew: "Расхождение часов: часы сервера отстают от времени провайдеров моделей больше чем на сутки.",
});

export const hasFlags = (c: Client) => c.installs.some((i) => i.flags.length > 0 || i.waiting);

/** Код активации: 26 знаков base32 группами. Показывается один раз. Выдуман. */
export const NEW_CODE = "K7Q2M-9XPD4-RV3HT-8WNC6-J5F";

// ── Счета self-hosted и платежи ──────────────────────────────────────────────────────────────────────────────────────

export type InvoiceKind = "license" | "updates" | "seats" | "topup";

export interface Invoice {
  id: string;
  no: string;
  clientId: string;
  kind: InvoiceKind;
  issued: string;
  due: string;
  status: "issued" | "paid" | "late";
  /** Что получит клиент после оплаты. */
  effect: string;
}

export const KIND_LABEL: Record<InvoiceKind, string> = {
  license: "Лицензия сервера и первые места",
  seats: "Места на месяц",
  topup: "Доплата за места",
  updates: "Продление обновлений на год",
};

export const INVOICES: Invoice[] = [
  { clientId: "osnova", due: "1 декабря 2026", effect: "«Оплачено до» — 31 декабря 2026. Сервер включится при ближайшей связи, в течение часа.", id: "v1", issued: "25 ноября 2026", kind: "seats", no: "2026-0432", status: "late" },
  { clientId: "zagotovka", due: "4 декабря 2026", effect: "Код сработает при активации. «Оплачено до» — конец декабря, «обновления до» — год от даты оплаты.", id: "v2", issued: "20 ноября 2026", kind: "license", no: "2026-0415", status: "issued" },
  { clientId: "primer", due: "12 декабря 2026", effect: "«Обновления до» сдвинутся на год: с 28 ноября 2027 на 28 ноября 2028.", id: "v3", issued: "28 ноября 2026", kind: "updates", no: "2026-0436", status: "issued" },
  { clientId: "testov", due: "15 декабря 2026", effect: "Та же установка получит обычную лицензию при ближайшей связи, без переустановки. «Оплачено до» — 31 декабря 2026.", id: "v4", issued: "1 декабря 2026", kind: "license", no: "2026-0440", status: "issued" },
  { clientId: "etalon", due: "25 декабря 2026", effect: "Доплата за 4 места на 12 дней уже в лицензии; счёт закрывает её.", id: "v5", issued: "25 ноября 2026", kind: "topup", no: "2026-0434", status: "issued" },
  { clientId: "primer", due: "1 декабря 2026", effect: "", id: "v6", issued: "25 ноября 2026", kind: "seats", no: "2026-0430", status: "paid" },
];

export const clientById = (id: string) => CLIENTS.find((c) => c.id === id) ?? CLIENTS[0]!;

// ── Последний отчёт установки (виден суперюзеру как есть) ──────────────────────────────────────────────────────────────

interface ReportError {
  code: string;
  component: string;
  count: number;
  /** Обезличенный номер человека. */
  actor: string;
  provider?: string;
  status?: number;
}

/** Ошибки по клиентам: без текстов, только код, часть системы и число раз. */
const REPORT_ERRORS: Record<string, ReportError[]> = {
  etalon: [{ actor: "5be07a91", code: "memory.queue-timeout", component: "worker", count: 4 }],
  primer: [
    { actor: "a3f9c1d2", code: "chat.stream-failed", component: "app", count: 3, provider: "openai-compatible", status: 504 },
    { actor: "5be07a91", code: "memory.queue-timeout", component: "worker", count: 1 },
  ],
};

/** Тело последнего отчёта клиента и когда он пришёл; `null`, если установки нет. */
export const reportFor = (c: Client) => {
  const i = c.installs.find((x) => x.status === "active" && !x.waiting) ?? c.installs.find((x) => x.status === "active");
  if (!i) return null;
  const invited = c.used > 2 ? 1 : 0;
  return {
    at: i.lastSeen.replace(", ", " в "),
    body: {
      installationId: i.id,
      version: i.version,
      seatsUsed: c.used,
      people: c.used - invited,
      invited,
      clockSkew: i.flags.includes("skew"),
      clockAhead: false,
      ownerChanges: i.flags.includes("owners") ? [{ seat: "7c20de", count: 5 }] : [],
      errors: REPORT_ERRORS[c.id] ?? [],
    },
  };
};

/** Нет связи с Metobe (ORGS-PLAN §14.6, ARCH §21.4): последняя успешная связь старше 2 суток, причина — по ошибке последней попытки. */
export const LINK_LAST_OK = "29 ноября в 09:12";

export type LinkKind = "dns" | "net" | "tls" | "proxy" | "node";

export const LINK_CAUSES: Record<LinkKind, { cause: string; fix: string | null }> = {
  dns: { cause: "Имя metobe.ru не находится: DNS сети его не знает.", fix: "Разрешите серверу обращаться к DNS и к имени metobe.ru." },
  net: { cause: "Соединение с metobe.ru не устанавливается: время вышло.", fix: "Откройте исходящие HTTPS-соединения к metobe.ru, порт 443, во внешнем межсетевом экране." },
  node: { cause: "Metobe ответил ошибкой 503.", fix: null },
  proxy: { cause: "Прокси не пропустил запрос.", fix: "Проверьте адрес и доступы прокси в «Платформа → Прокси»." },
  tls: { cause: "Сертификат metobe.ru не принят: прокси или межсетевой экран подменяет его.", fix: "Пропустите metobe.ru без вскрытия HTTPS или добавьте корневой сертификат вашей сети на сервер." },
};

/** Сколько осталось до «оплачено до» при отсутствии связи: уровень строгости считает сервер (больше 7 суток, меньше 7, меньше суток). */
export const LINK_LEFT = {
  "0": { date: "3 декабря 2026, 00:00", level: "error", left: "меньше суток" },
  "30": { date: "31 декабря 2026", level: "info", left: "30 дней" },
  "5": { date: "7 декабря 2026", level: "warning", left: "5 дней" },
} as const;
