import { describe, expect, it } from "vitest";

import {
  CONSENT_VERSION,
  formatLead,
  looksLikeEmail,
  parseLead,
  parseUtm,
} from "./lead";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
};

const valid = {
  company: "Ромашка",
  consent: "on",
  email: "anna@romashka.ru",
  size: "10-50",
};

describe("parseLead", () => {
  it("accepts a full request and defaults the hosting to «unknown»", () => {
    const result = parseLead(form(valid));
    expect(result).toEqual({
      lead: {
        company: "Ромашка",
        consent: true,
        email: "anna@romashka.ru",
        hosting: "unknown",
        size: "10-50",
        telegram: "",
      },
      ok: true,
    });
  });

  it("trims what was typed", () => {
    const result = parseLead(
      form({ ...valid, company: "  Ромашка ", email: " anna@romashka.ru " })
    );
    expect(result.ok && result.lead.company).toBe("Ромашка");
    expect(result.ok && result.lead.email).toBe("anna@romashka.ru");
  });

  it("refuses a request without the consent, and says why", () => {
    const { consent: _, ...rest } = valid;
    const result = parseLead(form(rest));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.consent).toBe(
      "Без согласия мы не можем принять заявку"
    );
  });

  it("names every field that is wrong, once", () => {
    const result = parseLead(
      form({ company: "Я", consent: "on", email: "not-an-email", size: "many" })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh copy; toSorted is past this project's ES target
      expect(Object.keys(result.errors).sort()).toEqual([
        "company",
        "email",
        "size",
      ]);
      expect(result.errors.size).toBe("Выберите размер команды");
    }
  });

  it("refuses an unknown hosting value", () => {
    expect(parseLead(form({ ...valid, hosting: "mainframe" })).ok).toBe(false);
  });
});

describe("parseUtm", () => {
  it("keeps the five known marks and drops everything else", () => {
    expect(
      parseUtm(
        JSON.stringify({ evil: "x", utm_medium: "cpc", utm_source: "ya" })
      )
    ).toEqual({ utm_medium: "cpc", utm_source: "ya" });
  });

  it("cuts a long value", () => {
    const out = parseUtm(JSON.stringify({ utm_source: "a".repeat(500) }));
    expect(out.utm_source).toHaveLength(100);
  });

  it("survives broken input", () => {
    expect(parseUtm("{nope")).toEqual({});
    expect(parseUtm("null")).toEqual({});
    expect(parseUtm("[]")).toEqual({});
  });
});

describe("formatLead", () => {
  const parsed = parseLead(
    form({ ...valid, hosting: "self", telegram: "@anna_k" })
  );
  const lead = parsed.ok ? parsed.lead : (undefined as never);
  const at = new Date("2026-12-01T09:30:00Z");

  it("puts what a salesperson needs on one line each", () => {
    const out = formatLead(lead, { at, page: "https://metobe.ru/", utm: {} });
    expect(out).toContain("Почта: anna@romashka.ru");
    expect(out).toContain("Компания: Ромашка");
    expect(out).toContain("Команда: 10–50");
    expect(out).toContain("Хочет: свой сервер");
    expect(out).toContain("Telegram: @anna_k");
    expect(out).toContain("Страница: https://metobe.ru/");
  });

  it("keeps the proof of the consent: edition and Moscow time", () => {
    const out = formatLead(lead, { at, page: "https://metobe.ru/", utm: {} });
    expect(out).toContain(`редакция ${CONSENT_VERSION}`);
    expect(out).toContain("12:30 МСК");
  });

  it("leaves out the lines that have nothing to say", () => {
    const bare = parseLead(form(valid));
    const out = formatLead(bare.ok ? bare.lead : (undefined as never), {
      at,
      page: "https://metobe.ru/",
      utm: {},
    });
    expect(out).not.toContain("Telegram");
    expect(out).not.toContain("Метки");
  });

  it("lists the marks of the visit", () => {
    const out = formatLead(lead, {
      at,
      page: "https://metobe.ru/",
      utm: { utm_medium: "cpc", utm_source: "ya" },
    });
    expect(out).toContain("Метки: utm_medium=cpc, utm_source=ya");
  });
});

describe("looksLikeEmail", () => {
  it("lets through what can be a mailbox, trimmed", () => {
    expect(looksLikeEmail(" anna@romashka.ru ")).toBe(true);
  });
  it("stops what cannot", () => {
    for (const bad of ["", "anna", "anna@", "anna@romashka", "a b@c.ru"]) {
      expect(looksLikeEmail(bad)).toBe(false);
    }
  });
});
