// Моки P40 «Лицензия и главный узел» (D49, ORGS-PLAN §14, ARCHITECTURE §21). Все цены, лимиты, суммы, версии и даты
// ВЫДУМАНЫ для прототипа: настоящие значения задаёт суперюзер в настройках платформы. Клиенты, люди и адреса —
// вымышленные. «Сегодня» в прототипе — 2 декабря 2026: декабрьские счета выставлены 25 ноября, срок был 1 декабря.

import { money } from "../_orgs/data";

export { money };

export const TODAY = "2 декабря 2026";
export const NOW_TIME = "04:12";

/** Цена места в месяц — одна на всех, без тарифов (D49). */
export const SEAT_PRICE = 1200;
/** Дней в декабре и сколько осталось с сегодняшнего (включая его): доплата считается по дням. */
export const DAYS_IN_MONTH = 31;
export const DAYS_LEFT = 30;
export const LICENSE_PRICE = 30000;
export const UPDATES_PRICE = 12000;

/** Доплата за остаток месяца за `n` новых мест. */
export const topUp = (n: number) => Math.round((n * SEAT_PRICE * DAYS_LEFT) / DAYS_IN_MONTH);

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
  /** Отключён: когда и до какого числа место заблокировано (правило 30 дней). */
  offAt?: string;
  lockedUntil?: string;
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
  { email: "igor@primer.example", id: "p7", name: "Игорь Т.", offAt: "30 ноября 2026", lockedUntil: "8 декабря 2026", role: "member", since: "8 ноября 2026", status: "off" },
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
  lastContact: `сегодня, ${NOW_TIME}`,
  paidUntil: "31 декабря 2026",
  seats: 10,
  trial: false,
  updatesUntil: "28 ноября 2027",
  version: "0.11.5",
};

export const TRIAL_SERVER: ServerLicense = {
  lastContact: `сегодня, ${NOW_TIME}`,
  paidUntil: "6 декабря 2026",
  seats: 3,
  trial: true,
  updatesUntil: "6 декабря 2026",
  version: "0.11.5",
};

/** Жёсткие лимиты пробной лицензии (выданы суперюзером): расход в деньгах на человека. */
export const TRIAL_LIMITS = { fiveHours: 300, week: 1500 };

/** Последний отправленный отчёт — как ушёл на узел (ARCHITECTURE §21.9). Человек в ошибках — обезличенный номер. */
export const LAST_REPORT = {
  at: "2026-12-02T04:12:07Z",
  chain: "n-8f21c0",
  clockSkew: false,
  errors: [
    {
      actor: "a3f9c1d2",
      code: "chat.stream-failed",
      component: "app",
      count: 3,
      firstAt: "2026-12-01T09:40:11Z",
      frames: ["apps/web/lib/chat/stream.ts:212"],
      lastAt: "2026-12-01T17:02:45Z",
      name: "TypeError",
      provider: "openai-compatible",
      status: 504,
    },
    {
      actor: "5be07a91",
      code: "memory.queue-timeout",
      component: "worker",
      count: 1,
      firstAt: "2026-12-02T01:15:30Z",
      frames: ["apps/worker/src/memory/queue.ts:88"],
      lastAt: "2026-12-02T01:15:30Z",
      name: "TimeoutError",
      status: null,
    },
  ],
  holdersDigest: "sha256:4c1d…e9a0",
  holdersVersion: 37,
  installationId: "inst-7f3a21",
  invited: 2,
  people: 6,
  seatsUsed: 8,
  seq: 412,
  version: "0.11.5",
};

export const FIELD_WHY: [string, string][] = [
  ["installationId, seq, at", "установка, порядок отчётов, сдвиг часов"],
  ["version", "какие версии живут"],
  ["seatsUsed, people, invited", "занятые места: люди и приглашения"],
  ["holdersVersion, holdersDigest", "совпадает ли список мест со списком узла"],
  ["clockSkew", "часы отстают от времени провайдеров больше чем на сутки"],
  ["errors", "код, часть системы, класс, файл и строка, провайдер и статус, число раз; человек — номер"],
];

export const OFF_REASONS = {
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
export type FlagKind = "silent" | "skew" | "copy" | "emails";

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

export interface SeatLock {
  id: string;
  /** Хеш почты, первые знаки: имени узел не знает. */
  hash: string;
  freedAt: string;
  until: string;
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
  locks: SeatLock[];
  /** Выданные вручную пробные лицензии. */
  trials: { grantedAt: string; until: string; seats: number; limits: string }[];
  /** Пояснение к отметке «смены почты». */
  emailChanges?: string;
  lastCodeAt?: string;
}

export const CLIENTS: Client[] = [
  {
    billingEmail: "buh@primer.example",
    id: "primer",
    installs: [{ activatedAt: "2 июля 2026", flags: [], id: "inst-7f3a21", lastSeen: `сегодня, ${NOW_TIME}`, silentDays: 0, status: "active", version: "0.11.5" }],
    lastCodeAt: "1 июля 2026",
    locks: [{ freedAt: "30 ноября 2026", hash: "a91f3c", id: "l1", until: "8 декабря 2026" }],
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
    locks: [],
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
    locks: [],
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
    locks: [],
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
    emailChanges: "Место 7c20de: 3 смены почты за ноябрь. Смена почты место не блокирует, отметка только для сведения.",
    id: "maket",
    installs: [
      { activatedAt: "20 ноября 2026", flags: ["emails"], id: "inst-aa03f9", lastSeen: "сегодня, 02:55", silentDays: 0, status: "active", version: "0.11.5" },
      { activatedAt: "2 декабря 2026", flags: [], id: "inst-0d18c6", lastSeen: "сегодня, 03:02", silentDays: 0, status: "active", version: "0.11.5", waiting: true },
    ],
    locks: [{ freedAt: "28 ноября 2026", hash: "3e7d1b", id: "l2", until: "18 декабря 2026" }],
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
    locks: [],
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
    locks: [],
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
    locks: [],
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
  emails: "Смены почты",
  silent: "Молчит",
  skew: "Часы",
};

export const FLAG_TITLE: Record<FlagKind, string> = {
  copy: "Похоже на копию",
  emails: "Частая смена почты",
  silent: "Установка молчит",
  skew: "Расхождение часов",
};

export const FLAG_TEXT = (c: Client, i: Installation): Record<FlagKind, string> => ({
  copy: "Похоже на копию: два сервера с одним id. Блокировки нет, решает суперюзер: выдать новый код (прежний перестанет действовать) или оставить как есть.",
  emails: c.emailChanges ?? "Больше двух смен почты на одно место за месяц.",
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
  amount: number;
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
  { amount: 8 * SEAT_PRICE, clientId: "osnova", due: "1 декабря 2026", effect: "«Оплачено до» — 31 декабря 2026. Сервер включится при ближайшей связи, в течение часа.", id: "v1", issued: "25 ноября 2026", kind: "seats", no: "2026-0432", status: "late" },
  { amount: LICENSE_PRICE + 5 * SEAT_PRICE, clientId: "zagotovka", due: "4 декабря 2026", effect: "Код сработает при активации. «Оплачено до» — конец декабря, «обновления до» — год от даты оплаты.", id: "v2", issued: "20 ноября 2026", kind: "license", no: "2026-0415", status: "issued" },
  { amount: UPDATES_PRICE, clientId: "primer", due: "12 декабря 2026", effect: "«Обновления до» сдвинутся на год: с 28 ноября 2027 на 28 ноября 2028.", id: "v3", issued: "28 ноября 2026", kind: "updates", no: "2026-0436", status: "issued" },
  { amount: LICENSE_PRICE + 3 * SEAT_PRICE, clientId: "testov", due: "15 декабря 2026", effect: "Та же установка получит обычную лицензию при ближайшей связи, без переустановки. «Оплачено до» — 31 декабря 2026.", id: "v4", issued: "1 декабря 2026", kind: "license", no: "2026-0440", status: "issued" },
  { amount: 4 * Math.round((SEAT_PRICE * 12) / 31), clientId: "etalon", due: "25 декабря 2026", effect: "Доплата за 4 места на 12 дней уже в лицензии; счёт закрывает её.", id: "v5", issued: "25 ноября 2026", kind: "topup", no: "2026-0434", status: "issued" },
  { amount: 10 * SEAT_PRICE, clientId: "primer", due: "1 декабря 2026", effect: "", id: "v6", issued: "25 ноября 2026", kind: "seats", no: "2026-0430", status: "paid" },
];

export interface Payment {
  id: string;
  date: string;
  payer: string;
  amount: number;
  purpose: string;
  why: string;
}

export const PAYMENTS: Payment[] = [
  { amount: UPDATES_PRICE, date: "1 декабря 2026", id: "pay1", payer: "ООО «Пример»", purpose: "Продление, без номера счёта", why: "Номер счёта и ИНН не найдены" },
  { amount: 8 * SEAT_PRICE, date: "1 декабря 2026", id: "pay2", payer: "Основа ООО", purpose: "Места за декабрь", why: "Плательщик не совпал с клиентом" },
  { amount: 15000, date: "30 ноября 2026", id: "pay3", payer: "ИП Тестов А. А.", purpose: "Оплата", why: "Сумма не совпала со счётом" },
];

/** Какие счета подходят к платежу: сначала совпавшие по сумме. */
export const candidates = (p: Payment, invoices: Invoice[]) =>
  invoices
    .filter((v) => v.status !== "paid")
    .map((v) => ({ exact: v.amount === p.amount, v }))
    .sort((a, b) => Number(b.exact) - Number(a.exact));

export const clientById = (id: string) => CLIENTS.find((c) => c.id === id) ?? CLIENTS[0]!;
