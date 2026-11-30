"use client";

import { createContext, use, useState } from "react";
import type { ReactNode } from "react";

import { useProto } from "../memory/frame";
import { CLIENTS, HUMANS, INVOICES, PAID, TRIAL_SERVER, clientById, plural } from "./data";
import type { Client, Human, Invoice, LinkKind, OffWhy } from "./data";
import { LINK_LEFT } from "./data";

// Состояние P40: где человек сейчас (экран и окно — в адресе: `scr`, `dlg`, `c`, `who`) и что он поменял руками
// (докупил места, сменил почту, выдал код или пробную лицензию, подтвердил перенос, отметил
// оплату, ). Остальные ручки — состояния экранов: `st` лицензия, `why` причина выключения,
// `cs` экран кода, `pl` людей.

export type Scr = "code" | "license" | "off" | "updates" | "updates-settings" | "add" | "people" | "clients" | "client" | "bills";
export type Dlg = "" | "email" | "trial" | "code" | "move" | "pay";

export const SERVER_SCREENS: Scr[] = ["code", "license", "off", "updates", "updates-settings", "add", "people"];

const useP40 = () => {
  const { knobs, setKnob, say } = useProto();
  const [extraSeats, setExtraSeats] = useState(0);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [renewed, setRenewed] = useState(false);
  const [trials, setTrials] = useState<Record<string, Client["trials"][number]>>({});
  const [codes, setCodes] = useState<Record<string, boolean>>({});
  const [moved, setMoved] = useState<string[]>([]);
  const [paid, setPaid] = useState<string[]>([]);
  const [pendingMail, setPendingMail] = useState<string[]>([]);

  const scr = (knobs.scr ?? "license") as Scr;
  // Пробная лицензия и её люди; после активации обычной (`act=done`) лимиты и метка пропадают, люди остаются.
  const trialStart = knobs.st === "trial";
  const act = knobs.act ?? "";
  const trial = trialStart && act !== "done";
  const base = trial ? TRIAL_SERVER : PAID;

  // У пробной лицензии 3 места и свои люди: двое включены.
  const humans: Human[] = (trialStart ? HUMANS.filter((h) => h.id === "p1" || h.id === "p2") : HUMANS).map((h) => ({ ...h, email: emails[h.id] ?? h.email }));
  const clients: Client[] = CLIENTS.map((c) => {
    let x: Client = { ...c };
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
  const invoices: Invoice[] = INVOICES.map((v) => ({ ...v, status: paid.includes(v.id) ? "paid" : v.status }));

  const go = (s: Scr, extra?: Record<string, string>) => {
    for (const [k, v] of Object.entries(extra ?? {})) setKnob(k, v);
    setKnob("dlg", "");
    setKnob("scr", s);
  };

  return {
    addSeats: (n: number) => {
      setExtraSeats((x) => x + n);
      say(`Добавлено ${n} ${plural(n, "место", "места", "мест")}. Доплата за остаток месяца уйдёт в следующий счёт`);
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
    pendingMail,
    moveConfirm: (c: Client) => {
      setMoved((x) => [...x, c.id]);
      say(`«${c.name}»: перенос подтверждён, прежняя установка перейдёт в «перенесена»`);
    },
    link: knobs.lk === "down",
    linkKind: (knobs.lw ?? "net") as LinkKind,
    linkLeft: (Object.hasOwn(LINK_LEFT, knobs.ld ?? "") ? knobs.ld : "30") as keyof typeof LINK_LEFT,
    priceNext: knobs.pr === "next",
    off: (knobs.why ?? "unpaid") as OffWhy,
    pl: knobs.pl ?? "free",
    renew: () => {
      setRenewed(true);
      say("Счёт на продление отправлен на почту для счетов");
    },
    renewed,
    scr,
    seatsBought: base.seats + extraSeats,
    setDlg: (d: Dlg, who?: string) => {
      if (who !== undefined) setKnob("who", who);
      setKnob("dlg", d);
    },
    trial,
    upd: (knobs.upd ?? "ended") as "ended" | "ok",
    act,
    setAct: (v: string) => setKnob("act", v),
    trialGrant: (c: Client, t: Client["trials"][number]) => {
      setTrials((x) => ({ ...x, [c.id]: t }));
      say(`«${c.name}»: выдана пробная лицензия до ${t.until}`);
    },
    who: knobs.who ?? "",
  };
};

export type P40 = ReturnType<typeof useP40>;

const Ctx = createContext<P40>(null as never);

export const P40Provider = ({ children }: { children: ReactNode }) => <Ctx value={useP40()}>{children}</Ctx>;
export const useP40State = () => use(Ctx);
