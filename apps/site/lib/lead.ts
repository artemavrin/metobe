import { z } from "zod";

// A request for trial access: what the form sends, how it is checked and how it reads in the sales channels.

export const TEAM_SIZE_IDS = ["lt10", "10-50", "50-200", "gt200"] as const;
export const HOSTING_IDS = ["cloud", "self", "unknown"] as const;

export type TeamSizeId = (typeof TEAM_SIZE_IDS)[number];
export type HostingId = (typeof HOSTING_IDS)[number];

export const TEAM_SIZE_LABELS: Record<TeamSizeId, string> = {
  "10-50": "10–50",
  "50-200": "50–200",
  gt200: "больше 200",
  lt10: "до 10",
};

export const HOSTING_LABELS: Record<HostingId, string> = {
  cloud: "Облако",
  self: "Свой сервер",
  unknown: "Пока не знаю",
};

/** A typed address that can be a mailbox at all; the server checks it properly. */
export const looksLikeEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u.test(value.trim());

/** The edition of the consent text the person agreed to; it travels with the request. */
export const CONSENT_VERSION = "2026-12-01";

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

export const leadSchema = z.object({
  company: z
    .string()
    .min(2, "Укажите компанию")
    .max(120, "Название длиннее 120 символов"),
  consent: z.literal(true, {
    error: "Без согласия мы не можем принять заявку",
  }),
  email: z
    .email("Введите корректный рабочий email")
    .max(254, "Адрес длиннее 254 символов"),
  hosting: z.enum(HOSTING_IDS),
  size: z.enum(TEAM_SIZE_IDS, { error: "Выберите размер команды" }),
  telegram: z.string().max(64, "Длиннее 64 символов"),
});

export type Lead = z.infer<typeof leadSchema>;
export type LeadField = keyof Lead;

export type LeadState =
  | { status: "idle" }
  | { status: "ok" }
  | {
      status: "error";
      fieldErrors?: Partial<Record<LeadField, string>>;
      message?: string;
      contact?: string;
    };

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};

export const parseLead = (
  form: FormData
):
  | { ok: true; lead: Lead }
  | { ok: false; errors: Partial<Record<LeadField, string>> } => {
  const result = leadSchema.safeParse({
    company: text(form, "company"),
    consent: form.get("consent") === "on",
    email: text(form, "email"),
    hosting: text(form, "hosting") || "unknown",
    size: text(form, "size"),
    telegram: text(form, "telegram"),
  });
  if (result.success) {
    return { lead: result.data, ok: true };
  }
  const errors: Partial<Record<LeadField, string>> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as LeadField;
    errors[key] ??= issue.message;
  }
  return { errors, ok: false };
};

/** The marks of the visit the form carries: only the five known keys, short strings, nothing else gets through. */
export const parseUtm = (raw: string): Record<string, string> => {
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) {
      return {};
    }
    const out: Record<string, string> = {};
    for (const key of UTM_KEYS) {
      const value = (data as Record<string, unknown>)[key];
      if (typeof value === "string" && value.length > 0) {
        out[key] = value.slice(0, 100);
      }
    }
    return out;
  } catch {
    return {};
  }
};

const MOSCOW = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
});

/** One text for every channel (mail, Telegram): what a salesperson needs to answer, and the proof of the consent. */
export const formatLead = (
  lead: Lead,
  meta: { at: Date; page: string; utm: Record<string, string> }
) => {
  const lines = [
    "Новая заявка с metobe.ru",
    "",
    `Почта: ${lead.email}`,
    `Компания: ${lead.company}`,
    `Команда: ${TEAM_SIZE_LABELS[lead.size]}`,
    `Хочет: ${HOSTING_LABELS[lead.hosting].toLowerCase()}`,
  ];
  if (lead.telegram) {
    lines.push(`Telegram: ${lead.telegram}`);
  }
  lines.push(
    `Согласие на обработку данных: да (редакция ${CONSENT_VERSION}), ${MOSCOW.format(meta.at)} МСК`,
    `Страница: ${meta.page}`
  );
  const marks = Object.entries(meta.utm).map(([k, v]) => `${k}=${v}`);
  if (marks.length > 0) {
    lines.push(`Метки: ${marks.join(", ")}`);
  }
  return lines.join("\n");
};
