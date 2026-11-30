"use client";

import { Badge } from "@metobe/ui/components/reui/badge";
import { Alert, AlertDescription, AlertTitle } from "@metobe/ui/components/reui/alert";
import { Button } from "@metobe/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@metobe/ui/components/dialog";
import { Input } from "@metobe/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@metobe/ui/components/input-group";
import { Tabs, TabsList, TabsTrigger } from "@metobe/ui/components/tabs";
import { ToggleGroup, ToggleGroupItem } from "@metobe/ui/components/toggle-group";
import { cn } from "@metobe/ui/lib/utils";
import { Check, ChevronRight, Copy, Gift, KeyRound, Search, TriangleAlert, Unlock } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Section } from "@/components/settings/rows";
import { SettingsHeader } from "@/components/settings/settings-shell";

import { NoteBar, Tile } from "../_orgs/frame";
import { usePhone } from "../privacy/frame";
import { CloudWindow, Page } from "./frame";
import { FLAG_LABEL, FLAG_TEXT, FLAG_TITLE, KIND_LABEL, NEW_CODE, STATE_LABEL, STATE_SHORT, TODAY, TRIAL_LIMITS, candidates, clientById, hasFlags, money, plural } from "./data";
import type { Client, ClientState, FlagKind, InstStatus, Installation, Invoice, Payment } from "./data";
import { useP40State } from "./state";

// Раздел суперюзера «Self-hosted» (D49, ARCHITECTURE §21): клиенты и карточка клиента, счета и очередь «Разобрать».
// Узел не знает людей клиента: у мест видны только хеши почт.

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const dateRu = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : iso;
};

const stateBadge = (st: ClientState, short?: boolean) => {
  const v = st === "active" ? "success-light" : st === "trial" ? "info-light" : st === "move-wait" ? "warning-light" : st === "not-activated" ? "secondary" : "destructive-light";
  return <Badge variant={v}>{(short ? STATE_SHORT : STATE_LABEL)[st]}</Badge>;
};

const instBadge = (i: Installation) => {
  if (i.waiting) return <Badge variant="warning-light">Ждёт подтверждения</Badge>;
  const m: Record<InstStatus, [string, "success-light" | "secondary" | "destructive-light"]> = {
    active: ["Активна", "success-light"],
    moved: ["Перенесена", "secondary"],
    revoked: ["Отозвана", "destructive-light"],
  };
  const [label, v] = m[i.status];
  return <Badge variant={v}>{label}</Badge>;
};

const flagBadge = (k: FlagKind) => (
  <Badge key={k} variant={k === "copy" ? "destructive-light" : "warning-light"}>
    {FLAG_LABEL[k]}
  </Badge>
);

const clientFlags = (c: Client): FlagKind[] => [...new Set(c.installs.flatMap((i) => i.flags))];

const current = (c: Client) => c.installs.find((i) => i.status === "active" && !i.waiting) ?? c.installs.find((i) => i.status === "active") ?? c.installs[0];

// ── Список ──────────────────────────────────────────────────────────────────────────────────────────────────────────

type Filter = "all" | "marks" | "trial" | "off";
const FILTERS: [Filter, string][] = [
  ["all", "Все"],
  ["marks", "С отметками"],
  ["trial", "Пробные"],
  ["off", "Выключенные"],
];

const byFilter = (c: Client, f: Filter) =>
  f === "all" || (f === "marks" ? hasFlags(c) : f === "trial" ? c.state === "trial" : c.state === "off-unpaid" || c.state === "revoked" || c.state === "not-activated");

export const ClientsScreen = () => {
  const s = useP40State();
  const phone = usePhone();
  const [f, setF] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const list = s.clients.filter((c) => byFilter(c, f) && (q.trim() === "" || c.name.toLowerCase().includes(q.trim().toLowerCase())));
  const open = (c: Client) => s.go("client", { c: c.id });
  return (
    <CloudWindow active="clients" title="Клиенты self-hosted">
      <Page wide>
        <SettingsHeader description="Клиенты, у которых Metobe стоит на своём сервере: места, срок, установки и отметки." title="Клиенты self-hosted" />
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="max-w-xs max-sm:max-w-none">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput aria-label="Название клиента" onChange={(e) => setQ(e.target.value)} placeholder="Название клиента" value={q} />
          </InputGroup>
          <ToggleGroup className="max-w-full overflow-x-auto" onValueChange={(v) => v[0] && setF(v[0] as Filter)} size="sm" spacing={0} value={[f]} variant="outline">
            {FILTERS.map(([id, label]) => (
              <ToggleGroupItem key={id} value={id}>
                {label}
                <span className="text-muted-foreground ml-1 tabular-nums">{s.clients.filter((c) => byFilter(c, id)).length}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {list.length === 0 && <p className="text-muted-foreground">Ничего не нашлось.</p>}
        {phone ? (
          <div className="flex flex-col gap-2">
            {list.map((c) => (
              <button className="hover:bg-muted/40 flex flex-col gap-2 rounded-lg border p-3 text-left transition-colors duration-150" key={c.id} onClick={() => open(c)} type="button">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium">{c.name}</span>
                  {stateBadge(c.state)}
                </span>
                <span className="text-muted-foreground text-xs">
                  Места {c.used} из {c.seats} · оплачено до {c.paidUntil ?? "—"}
                </span>
                {clientFlags(c).length > 0 && <span className="flex flex-wrap gap-1">{clientFlags(c).map(flagBadge)}</span>}
              </button>
            ))}
          </div>
        ) : (
          list.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_td]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2 [&_th]:font-normal [&_th]:whitespace-nowrap">
                <thead className="text-muted-foreground bg-muted/40 text-left text-xs">
                  <tr>
                    <th>Клиент</th>
                    <th>Состояние</th>
                    <th className="text-right">Места</th>
                    <th>Оплачено до</th>
                    <th>Обновления до</th>
                    <th>Установка</th>
                    <th>Последняя связь</th>
                    <th>Отметки</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {list.map((c) => {
                    const i = current(c);
                    return (
                      <tr className="hover:bg-muted/40 cursor-pointer transition-colors duration-150" key={c.id} onClick={() => open(c)}>
                        <td className="font-medium">{c.name}</td>
                        <td>{stateBadge(c.state, true)}</td>
                        <td className="text-right tabular-nums">
                          {c.used} из {c.seats}
                        </td>
                        <td className="tabular-nums">{c.paidUntil ?? "—"}</td>
                        <td className="tabular-nums">{c.updatesUntil ?? "—"}</td>
                        <td>{i ? instBadge(i) : <span className="text-muted-foreground">—</span>}</td>
                        <td className="text-muted-foreground tabular-nums">{i?.lastSeen ?? "—"}</td>
                        <td>
                          <span className="flex gap-1">{clientFlags(c).map(flagBadge)}</span>
                        </td>
                        <td>
                          <ChevronRight className="text-muted-foreground size-4" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </Page>
      <NoteBar />
    </CloudWindow>
  );
};

// ── Карточка клиента ────────────────────────────────────────────────────────────────────────────────────────────────

export const ClientScreen = () => {
  const s = useP40State();
  const phone = usePhone();
  const c = s.clientNow(s.client.id);
  const waiting = c.installs.find((i) => i.waiting);
  const marks = c.installs.flatMap((i) => i.flags.map((k) => ({ i, k })));
  const lastTrial = c.trials[0];
  const license = c.state === "trial" ? "Пробная" : c.state === "not-activated" ? "Не активирована" : "Обычная";
  return (
    <CloudWindow active="clients" back={() => s.go("clients")} title={c.name}>
      <Page wide>
        <div className="flex flex-col gap-3">
          {!phone && (
            <button className="text-muted-foreground hover:text-foreground w-fit text-xs transition-colors duration-150" onClick={() => s.go("clients")} type="button">
              ← Клиенты self-hosted
            </button>
          )}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">{c.name}</h1>
                {stateBadge(c.state)}
              </div>
              <p className="text-muted-foreground">Почта для счетов: {c.billingEmail}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => s.setDlg("code", c.id)} variant="outline">
                <KeyRound />
                Выдать код
              </Button>
              <Button onClick={() => s.setDlg("trial", c.id)} variant="outline">
                <Gift />
                Выдать пробную лицензию
              </Button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-4">
          <Tile hint={c.locks.length ? `${c.locks.length} заблокировано` : undefined} label="Места" value={`${c.used} из ${c.seats}`} />
          <Tile label="Оплачено до" value={c.paidUntil ?? "—"} />
          <Tile label="Обновления до" value={c.updatesUntil ?? "—"} />
          <Tile hint={lastTrial && c.state === "trial" ? `до ${lastTrial.until}` : undefined} label="Лицензия" value={license} />
        </div>
        {waiting && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>Перенос ждёт подтверждения</AlertTitle>
            <AlertDescription>
              <span className="block">
                Новая установка {waiting.id} запросила перенос {waiting.activatedAt}. Предыдущий перенос был 20 ноября, чаще раза в 30 дней узел держит перенос до подтверждения. Прежняя установка продолжает работать.
              </span>
              <span className="mt-2 flex gap-2">
                <Button onClick={() => s.setDlg("move", c.id)} size="sm">
                  Подтвердить перенос
                </Button>
              </span>
            </AlertDescription>
          </Alert>
        )}
        {marks.length > 0 && (
          <Section title="Отметки">
            <div className="flex flex-col gap-2">
              {marks.map(({ i, k }) => (
                <Alert key={`${i.id}-${k}`} variant={k === "copy" ? "destructive" : "warning"}>
                  <TriangleAlert />
                  <AlertTitle>{FLAG_TITLE[k]}</AlertTitle>
                  <AlertDescription>
                    {FLAG_TEXT(c, i)[k]} <span className="text-muted-foreground">Установка {i.id}.</span>
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          </Section>
        )}
        <Section title="Установки">
          {c.installs.length === 0 ? (
            <p className="text-muted-foreground">Клиент ещё не активировал сервер. Код выдан {c.lastCodeAt ?? "при заведении клиента"}.</p>
          ) : (
            phone ? (
              <div className="divide-y rounded-lg border">
                {c.installs.map((i) => (
                  <div className="flex flex-col gap-1.5 px-4 py-3" key={i.id}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs">{i.id}</span>
                      {instBadge(i)}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      Активирована {i.activatedAt} · связь {i.lastSeen} · версия {i.version}
                    </span>
                    {i.flags.length > 0 && <span className="flex flex-wrap gap-1">{i.flags.map(flagBadge)}</span>}
                  </div>
                ))}
              </div>
            ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_td]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2 [&_th]:font-normal [&_th]:whitespace-nowrap">
                <thead className="text-muted-foreground bg-muted/40 text-left text-xs">
                  <tr>
                    <th>Установка</th>
                    <th>Состояние</th>
                    <th>Активирована</th>
                    <th>Последняя связь</th>
                    <th>Версия</th>
                    <th>Отметки</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {c.installs.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono text-xs">{i.id}</td>
                      <td>{instBadge(i)}</td>
                      <td className="tabular-nums">{i.activatedAt}</td>
                      <td className="tabular-nums">{i.lastSeen}</td>
                      <td className="tabular-nums">{i.version}</td>
                      <td>
                        <span className="flex gap-1">{i.flags.map(flagBadge)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )
          )}
        </Section>
        <Section meta="Узел знает только хеш почты, имени человека не знает" title="Заблокированные места">
          {c.locks.length === 0 ? (
            <p className="text-muted-foreground">Заблокированных мест нет.</p>
          ) : (
            <div className="divide-y rounded-lg border">
              {c.locks.map((l) => (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" key={l.id}>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">
                      Место <span className="font-mono text-xs">{l.hash}…</span>
                    </span>
                    <span className="text-muted-foreground text-xs">
                      Освобождено {l.freedAt}, заблокировано до {l.until}
                    </span>
                  </span>
                  <Button onClick={() => s.setDlg("unlock", l.id)} size="sm" variant="outline">
                    <Unlock />
                    Разблокировать
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Section>
        {c.trials.length > 0 && (
          <Section title="Выданные пробные лицензии">
            <div className="divide-y rounded-lg border">
              {c.trials.map((t, n) => (
                <div className="flex flex-col gap-0.5 px-4 py-3" key={`${t.grantedAt}-${n}`}>
                  <span className="font-medium">
                    Выдана {t.grantedAt}, до {t.until}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {t.seats} {plural(t.seats, "место", "места", "мест")}. Лимиты на человека: {t.limits}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </Page>
      <ClientDialogs c={c} />
      <NoteBar />
    </CloudWindow>
  );
};

// ── Окна действий ───────────────────────────────────────────────────────────────────────────────────────────────────

const Confirm = ({ open, title, text, action, onClose, onConfirm }: { open: boolean; title: string; text: ReactNode; action: string; onClose: () => void; onConfirm: () => void }) => (
  <Dialog onOpenChange={(o) => !o && onClose()} open={open}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          Отмена
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {action}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-sm font-medium">{label}</span>
    {children}
    {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
  </label>
);

const Num = ({ value, onChange, label, suffix }: { value: number; onChange: (n: number) => void; label: string; suffix?: string }) => (
  <div className="flex items-center gap-2">
    <Input aria-label={label} className="w-28 text-right tabular-nums" inputMode="numeric" onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)} value={value} />
    {suffix && <span className="text-muted-foreground text-sm">{suffix}</span>}
  </div>
);

const CodeDialog = ({ c, open }: { c: Client; open: boolean }) => {
  const s = useP40State();
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const close = () => {
    setShown(false);
    setCopied(false);
    s.setDlg("");
  };
  return (
    <Dialog onOpenChange={(o) => !o && close()} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown ? "Новый код" : "Выдать код активации"}</DialogTitle>
          <DialogDescription>
            {shown
              ? "Код показывается один раз: на узле хранится только хеш. Передайте его клиенту."
              : `«${c.name}»: код привязан к клиенту, а не к машине. Новый код заменяет прежний, прежний перестаёт действовать. Тот же код на втором сервере — перенос.`}
          </DialogDescription>
        </DialogHeader>
        {shown && (
          <div className="bg-muted/40 flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5">
            <span className="font-mono text-sm tracking-wide break-all">{NEW_CODE}</span>
            <Button
              aria-label="Скопировать код"
              onClick={() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              size="icon-sm"
              variant="ghost"
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
        )}
        <DialogFooter>
          {shown ? (
            <Button onClick={close}>Готово</Button>
          ) : (
            <>
              <Button onClick={close} variant="outline">
                Отмена
              </Button>
              <Button
                onClick={() => {
                  s.issueCode(c);
                  setShown(true);
                }}
              >
                Выдать код
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const TrialDialog = ({ c, open }: { c: Client; open: boolean }) => {
  const s = useP40State();
  const [until, setUntil] = useState("2026-12-09");
  const [seats, setSeats] = useState(3);
  const [five, setFive] = useState(TRIAL_LIMITS.fiveHours);
  const [week, setWeek] = useState(TRIAL_LIMITS.week);
  const close = () => s.setDlg("");
  const bad = seats < 1 || five < 1 || week < 1 || week < five || until === "";
  return (
    <Dialog onOpenChange={(o) => !o && close()} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Выдать пробную лицензию</DialogTitle>
          <DialogDescription>
            «{c.name}»: без оплаты. Сервер выключится в указанную дату, как при неоплате. Повторную лицензию выдаёт только суперюзер.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field hint="По умолчанию 7 дней от сегодняшней даты" label="Действует до">
            <Input className="w-44" onChange={(e) => setUntil(e.target.value)} type="date" value={until} />
          </Field>
          <Field hint="По умолчанию 3" label="Места">
            <Num label="Места" onChange={setSeats} value={seats} />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Жёсткие лимиты на человека</span>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
              <span className="text-sm">5 часов</span>
              <Num label="Лимит на 5 часов" onChange={setFive} suffix="₽" value={five} />
              <span className="text-sm">Неделя</span>
              <Num label="Лимит на неделю" onChange={setWeek} suffix="₽" value={week} />
            </div>
            <span className="text-muted-foreground text-xs">
              Значения из шаблона платформы. Админ клиента может только ужесточить лимит, ослабить нельзя. Расход считается в деньгах.
            </span>
            {week < five && <span className="text-destructive text-xs">Лимит на неделю меньше лимита на 5 часов.</span>}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Отмена
          </Button>
          <Button
            disabled={bad}
            onClick={() => {
              s.trialGrant(c, { grantedAt: TODAY, limits: `5 часов — ${money(five)}, неделя — ${money(week)}`, seats, until: dateRu(until) });
              close();
            }}
          >
            Выдать
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const ClientDialogs = ({ c }: { c: Client }) => {
  const s = useP40State();
  const lock = c.locks.find((l) => l.id === s.who);
  const waiting = c.installs.find((i) => i.waiting);
  return (
    <>
      <CodeDialog c={c} key={`code-${s.dlg === "code"}`} open={s.dlg === "code"} />
      <TrialDialog c={c} key={`trial-${s.dlg === "trial"}`} open={s.dlg === "trial"} />
      <Confirm
        action="Разблокировать"
        onClose={() => s.setDlg("")}
        onConfirm={() => lock && s.unlock(c, lock.id)}
        open={s.dlg === "unlock" && !!lock}
        text={`Место ${lock?.hash}… освободили ${lock?.freedAt}, оно заблокировано до ${lock?.until}. После разблокировки его можно отдать другому человеку сразу.`}
        title="Разблокировать место"
      />
      <Confirm
        action="Подтвердить перенос"
        onClose={() => s.setDlg("")}
        onConfirm={() => s.moveConfirm(c)}
        open={s.dlg === "move" && !!waiting}
        text={`Установка ${waiting?.id} станет активной, прежняя получит «перенесена» и встанет при следующей связи. Клиент получит письмо о переносе.`}
        title="Подтвердить перенос"
      />
    </>
  );
};

// ── Счета и платежи ─────────────────────────────────────────────────────────────────────────────────────────────────

const invoiceBadge = (v: Invoice) =>
  v.status === "paid" ? <Badge variant="success-light">Оплачен</Badge> : v.status === "late" ? <Badge variant="destructive-light">Просрочен</Badge> : <Badge variant="warning-light">Выставлен</Badge>;

const ORDER = { issued: 1, late: 0, paid: 2 } as const;

export const BillsScreen = () => {
  const s = useP40State();
  const phone = usePhone();
  const invoices = [...s.invoices].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const unpaid = invoices.filter((v) => v.status !== "paid");
  const payInvoice = s.invoices.find((v) => v.id === s.who);
  const payment = s.payments.find((p) => p.id === s.who);
  return (
    <CloudWindow active="bills" title="Счета и платежи">
      <Page wide>
        <SettingsHeader
          description="Счета за лицензию сервера, места, доплаты и продление обновлений. «Оплачен» ставится вручную, платежи без совпадения разбираются отдельно."
          title="Счета и платежи"
        />
        <Tabs onValueChange={(v) => s.go("bills", { tab: String(v) })} value={s.tab}>
          <TabsList variant="line">
            <TabsTrigger value="bills">
              Счета <span className="text-muted-foreground ml-1 tabular-nums">{unpaid.length}</span>
            </TabsTrigger>
            <TabsTrigger value="review">
              Разобрать <span className="text-muted-foreground ml-1 tabular-nums">{s.payments.length}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {s.tab === "bills" ? (
          phone ? (
            <div className="flex flex-col gap-2">
              {invoices.map((v) => (
                <div className="flex flex-col gap-2 rounded-lg border p-3" key={v.id}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium">{clientById(v.clientId).name}</span>
                    {invoiceBadge(v)}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {v.no} · {KIND_LABEL[v.kind]} · срок {v.due}
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium tabular-nums">{money(v.amount)}</span>
                    {v.status !== "paid" && (
                      <Button onClick={() => s.setDlg("pay", v.id)} size="sm" variant="outline">
                        Оплачен
                      </Button>
                    )}
                  </span>
                </div>
              ))}
            </div>
          ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_td]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2 [&_th]:font-normal [&_th]:whitespace-nowrap">
              <thead className="text-muted-foreground bg-muted/40 text-left text-xs">
                <tr>
                  <th>Счёт</th>
                  <th>Клиент</th>
                  {!phone && <th>За что</th>}
                  <th className="text-right">Сумма</th>
                  {!phone && <th>Срок</th>}
                  <th>Статус</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.map((v) => (
                  <tr key={v.id}>
                    <td className="font-mono text-xs">{v.no}</td>
                    <td className="font-medium">{clientById(v.clientId).name}</td>
                    {!phone && <td className="text-muted-foreground">{KIND_LABEL[v.kind]}</td>}
                    <td className="text-right tabular-nums">{money(v.amount)}</td>
                    {!phone && <td className="text-muted-foreground tabular-nums">{v.due}</td>}
                    <td>{invoiceBadge(v)}</td>
                    <td className="text-right">
                      {v.status !== "paid" && (
                        <Button onClick={() => s.setDlg("pay", v.id)} size="sm" variant="outline">
                          Оплачен
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )
        ) : s.payments.length === 0 ? (
          <p className="text-muted-foreground">Все платежи разобраны.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-muted-foreground">Платежи, которые не совпали со счётом по номеру, ИНН и сумме. Привяжите платёж к счёту или пометьте чужим.</p>
            <div className="divide-y rounded-lg border">
              {s.payments.map((p) => (
                <div className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center" key={p.id}>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.payer}</span>
                      <span className="font-medium tabular-nums">{money(p.amount)}</span>
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {p.date} · «{p.purpose}»
                    </span>
                    <span className="text-warning-foreground text-xs">{p.why}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => s.setDlg("match", p.id)} size="sm">
                      Привязать к счёту
                    </Button>
                    <Button onClick={() => s.markForeign(p)} size="sm" variant="outline">
                      Чужой
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Page>
      <Confirm
        action="Отметить оплаченным"
        onClose={() => s.setDlg("")}
        onConfirm={() => payInvoice && s.markPaid(payInvoice)}
        open={s.dlg === "pay" && !!payInvoice}
        text={
          payInvoice && (
            <>
              Счёт {payInvoice.no}, {clientById(payInvoice.clientId).name}, {money(payInvoice.amount)}. {payInvoice.effect}
            </>
          )
        }
        title="Отметить счёт оплаченным"
      />
      <MatchDialog key={s.who} open={s.dlg === "match" && !!payment} p={payment} />
      <NoteBar />
    </CloudWindow>
  );
};

const MatchDialog = ({ p, open }: { p?: Payment; open: boolean }) => {
  const s = useP40State();
  const list = p ? candidates(p, s.invoices) : [];
  const [pick, setPick] = useState<string | null>(null);
  const chosen = pick ?? list.find((x) => x.exact)?.v.id ?? null;
  const target = list.find((x) => x.v.id === chosen)?.v;
  const close = () => s.setDlg("");
  return (
    <Dialog onOpenChange={(o) => !o && close()} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Привязать платёж к счёту</DialogTitle>
          <DialogDescription>
            {p?.payer}, {p && money(p.amount)}, {p?.date}. Счета с той же суммой — сверху.
          </DialogDescription>
        </DialogHeader>
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto" role="radiogroup">
          {list.map(({ v, exact }) => (
            <button
              aria-checked={chosen === v.id}
              className={cn("flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-150", chosen === v.id ? "border-foreground/40 bg-muted/60" : "hover:bg-muted/40")}
              key={v.id}
              onClick={() => setPick(v.id)}
              role="radio"
              type="button"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  {v.no} · {clientById(v.clientId).name}
                </span>
                <span className="text-muted-foreground truncate text-xs">
                  {KIND_LABEL[v.kind]}, срок {v.due}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {exact && <Badge variant="success-light">Сумма совпала</Badge>}
                <span className="tabular-nums">{money(v.amount)}</span>
              </span>
            </button>
          ))}
        </div>
        {target && p && target.amount !== p.amount && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertDescription>Сумма платежа {money(p.amount)}, сумма счёта {money(target.amount)}. Счёт будет отмечен оплаченным целиком.</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Отмена
          </Button>
          <Button
            disabled={!target}
            onClick={() => {
              if (p && target) s.match(p, target);
              close();
            }}
          >
            Привязать
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
