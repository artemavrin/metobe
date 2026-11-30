"use client";

import { createContext, use, useState } from "react";
import type { ReactNode } from "react";

import { useProto } from "../memory/frame";
import { CLIENTS, HUMANS, INVOICES, PAID, PAYMENTS, TRIAL_SERVER, UPDATES_PRICE, clientById, plural } from "./data";
import type { Client, Human, Invoice, OffWhy, Payment } from "./data";

// Состояние P40: где человек сейчас (экран и окно — в адресе: `scr`, `dlg`, `c`, `who`) и что он поменял руками
// (докупил места, сменил почту, выдал код или пробную лицензию, разблокировал место, подтвердил перенос, отметил
// оплату, сопоставил платёж). Остальные ручки — состояния экранов: `st` лицензия, `why` причина выключения,
// `cs` экран кода, `pl` людей, `tab` счета.

export type Scr = "code" | "license" | "off" | "updates" | "add" | "people" | "clients" | "client" | "bills";
export type Dlg = "" | "email" | "trial" | "code" | "unlock" | "move" | "pay" | "match";

export const SERVER_SCREENS: Scr[] = ["code", "license", "off", "updates", "add", "people"];

const useP40 = () => {
  const { knobs, setKnob, say } = useProto();
  const [extraSeats, setExtraSeats] = useState(0);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [renewed, setRenewed] = useState(false);
  const [trials, setTrials] = useState<Record<string, Client["trials"][number]>>({});
  const [codes, setCodes] = useState<Record<string, boolean>>({});
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [moved, setMoved] = useState<string[]>([]);
  const [paid, setPaid] = useState<string[]>([]);
  const [matched, setMatched] = useState<Record<string, string>>({});
  const [foreign, setForeign] = useState<string[]>([]);
  const [pendingMail, setPendingMail] = useState<string[]>([]);

  const scr = (knobs.scr ?? "license") as Scr;
  const trial = knobs.st === "trial";
  const base = trial ? TRIAL_SERVER : PAID;

  // У пробной лицензии 3 места и свои люди: двое включены.
  const humans: Human[] = (trial ? HUMANS.filter((h) => h.id === "p1" || h.id === "p2") : HUMANS).map((h) => ({ ...h, email: emails[h.id] ?? h.email }));
  const clients: Client[] = CLIENTS.map((c) => {
    let x: Client = { ...c, locks: c.locks.filter((l) => !unlocked.includes(l.id)) };
    const t = trials[c.id];
    if (t) x = { ...x, paidUntil: t.until, seats: t.seats, state: "trial", trials: [t, ...x.trials], updatesUntil: t.until };
    if (moved.includes(c.id)) {
      x = {
        ...x,
        installs: x.installs.map((i) => (i.waiting ? { ...i, flags: [], waiting: false } : i.status === "active" ? { ...i, status: "moved" as const } : i)),
        state: "active",
      };
    }
    return x;
  });
  const invoices: Invoice[] = INVOICES.map((v) => ({ ...v, status: paid.includes(v.id) || Object.values(matched).includes(v.id) ? "paid" : v.status }));
  const payments: Payment[] = PAYMENTS.filter((p) => !matched[p.id] && !foreign.includes(p.id));

  const go = (s: Scr, extra?: Record<string, string>) => {
    for (const [k, v] of Object.entries(extra ?? {})) setKnob(k, v);
    setKnob("dlg", "");
    setKnob("scr", s);
  };

  return {
    addSeats: (n: number, topUp: number) => {
      setExtraSeats((x) => x + n);
      say(`Добавлено ${n} ${plural(n, "место", "места", "мест")}. Доплата ${new Intl.NumberFormat("ru-RU").format(topUp)} ₽ уйдёт в следующий счёт`);
    },
    base,
    changeEmail: (h: Human, email: string) => {
      setEmails((x) => ({ ...x, [h.id]: email }));
      setPendingMail((x) => [...x, h.id]);
      say(`${h.name === "—" ? h.email : h.name}: запрос отправлен узлу, новая почта действует после новой лицензии`);
    },
    client: clientById(knobs.c ?? "primer"),
    clientNow: (id: string) => clients.find((c) => c.id === id) ?? clients[0]!,
    clients,
    cs: knobs.cs ?? "empty",
    dlg: (knobs.dlg ?? "") as Dlg,
    extraSeats,
    go,
    humans,
    invoices,
    issueCode: (c: Client) => {
      setCodes((x) => ({ ...x, [c.id]: true }));
      say(`«${c.name}»: выдан новый код, прежний не действует`);
    },
    issued: codes,
    markPaid: (v: Invoice) => {
      setPaid((x) => [...x, v.id]);
      say(`Счёт ${v.no} отмечен оплаченным`);
    },
    markForeign: (p: Payment) => {
      setForeign((x) => [...x, p.id]);
      say(`Платёж ${p.payer} помечен чужим`);
    },
    pendingMail,
    match: (p: Payment, v: Invoice) => {
      setMatched((x) => ({ ...x, [p.id]: v.id }));
      say(`Платёж сопоставлен со счётом ${v.no}, счёт оплачен`);
    },
    moveConfirm: (c: Client) => {
      setMoved((x) => [...x, c.id]);
      say(`«${c.name}»: перенос подтверждён, прежняя установка перейдёт в «перенесена»`);
    },
    off: (knobs.why ?? "unpaid") as OffWhy,
    payments,
    pl: knobs.pl ?? "free",
    renew: () => {
      setRenewed(true);
      say(`Счёт на продление ${new Intl.NumberFormat("ru-RU").format(UPDATES_PRICE)} ₽ отправлен на почту для счетов`);
    },
    renewed,
    scr,
    seatsBought: base.seats + extraSeats,
    setDlg: (d: Dlg, who?: string) => {
      if (who !== undefined) setKnob("who", who);
      setKnob("dlg", d);
    },
    tab: knobs.tab ?? "bills",
    trial,
    trialGrant: (c: Client, t: Client["trials"][number]) => {
      setTrials((x) => ({ ...x, [c.id]: t }));
      say(`«${c.name}»: выдана пробная лицензия до ${t.until}`);
    },
    unlock: (c: Client, lockId: string) => {
      setUnlocked((x) => [...x, lockId]);
      say(`«${c.name}»: место разблокировано`);
    },
    who: knobs.who ?? "",
  };
};

export type P40 = ReturnType<typeof useP40>;

const Ctx = createContext<P40>(null as never);

export const P40Provider = ({ children }: { children: ReactNode }) => <Ctx value={useP40()}>{children}</Ctx>;
export const useP40State = () => use(Ctx);
