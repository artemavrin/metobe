"use client";

import { Badge } from "@metobe/ui/components/reui/badge";
import { Alert, AlertDescription, AlertTitle } from "@metobe/ui/components/reui/alert";
import { IconTile } from "@metobe/ui/components/reui/icon-tile";
import { Button } from "@metobe/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@metobe/ui/components/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@metobe/ui/components/dropdown-menu";
import { Input } from "@metobe/ui/components/input";
import { Check, CircleAlert, Clock, Ellipsis, KeyRound, Minus, PackageOpen, Plus, RefreshCw, ServerOff, TriangleAlert, UserPlus } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Row, Rows, Section } from "@/components/settings/rows";
import { SettingsHeader } from "@/components/settings/settings-shell";

import { Tile } from "../_orgs/frame";
import { NoteBar } from "../_orgs/frame";
import { useProto } from "../memory/frame";
import { usePhone } from "../privacy/frame";
import { Center, Page, ServerWindow } from "./frame";
import { LINK_LAST_OK, OFF_REASONS, PAID, ROLE_LABEL, TRIAL_LIMITS, UPDATES_ENDED, UPDATES_OK_UNTIL, DAYS_IN_MONTH, DAYS_LEFT, money, plural } from "./data";
import type { Human } from "./data";
import { LinkBanner } from "./link";
import { useP40State } from "./state";

// Экраны сервера клиента (D49, ARCHITECTURE §21.8): ввод кода, «Лицензия», выключенный сервер, «Обновления
// закончились», «Добавить места», «Люди». Админ или владелец. Без активации, при выключении и при конце обновлений
// есть только один экран — без бокового меню.

const MONTH = "декабря";

// ── Ввод кода ───────────────────────────────────────────────────────────────────────────────────────────────────────

const CODE_SAMPLE = "K7Q2M-9XPD4-RV3HT-8WNC6-J5F";

export const CodeScreen = () => {
  const s = useP40State();
  const { say } = useProto();
  const [code, setCode] = useState(s.cs === "empty" ? "" : CODE_SAMPLE);
  const [touched, setTouched] = useState(false);
  const cs = s.cs;
  const empty = touched && code.trim() === "";
  return (
    <ServerWindow bare title="Активация">
      <Center>
        <div className="flex flex-col items-start gap-3">
          <IconTile variant="frame">
            <KeyRound />
          </IconTile>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight">Введите код активации</h1>
            <p className="text-muted-foreground">Без активации сервер не работает. Код выдаёт поставщик лицензии после оплаты лицензии сервера и первых мест или вместе с пробной лицензией.</p>
          </div>
        </div>
        <LinkBanner code />
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Код активации</span>
            <Input
              aria-invalid={cs === "wrong" || empty}
              autoComplete="off"
              className="font-mono tracking-wide"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXX"
              spellCheck={false}
              value={code}
            />
          </label>
          {empty && <p className="text-destructive text-xs">Введите код.</p>}
        </div>
        {cs === "wrong" && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>Код не найден</AlertTitle>
            <AlertDescription>Код введён неверно или заменён новым. Проверьте код или запросите новый у поставщика лицензии.</AlertDescription>
          </Alert>
        )}
        {cs === "unpaid" && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>Лицензия не оплачена</AlertTitle>
            <AlertDescription>Код верный, но лицензия сервера и первые места не оплачены. Активация станет доступна после оплаты.</AlertDescription>
          </Alert>
        )}
        {cs === "move" && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>Это перенос</AlertTitle>
            <AlertDescription>Код уже активирован на другом сервере. Прежний сервер выключится и больше не получит лицензию. Перенос возможен не чаще раза в 30 дней.</AlertDescription>
          </Alert>
        )}
        {cs === "wait" && (
          <Alert variant="info">
            <Clock />
            <AlertTitle>Перенос ждёт подтверждения</AlertTitle>
            <AlertDescription>Предыдущий перенос был 20 ноября, повторный возможен не чаще раза в 30 дней. Поставщик лицензии подтверждает перенос вручную. Прежний сервер работает, пока перенос не подтверждён.</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          {cs === "move" ? (
            <>
              <Button onClick={() => s.go("license")}>Подтвердить перенос</Button>
              <Button onClick={() => s.go("code", { cs: "empty" })} variant="outline">
                Отмена
              </Button>
            </>
          ) : (
            <Button
              disabled={cs === "wait"}
              onClick={() => {
                setTouched(true);
                if (code.trim() === "") return;
                say("Активация: сервер создаёт ключ установки и связывается с узлом");
                s.go("license");
              }}
            >
              Активировать
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-xs">Если установка пустая и код указан при установке, сервер активируется сам. Если в установке уже есть люди, код вводится здесь.</p>
      </Center>
      <NoteBar />
    </ServerWindow>
  );
};

// ── Активация обычной лицензии вместо пробной ────────────────────────────────────────────────────────────────────────

/** Поле кода: пробная лицензия → обычная. Состояния `act=wrong|unpaid`; успех — `onDone`. */
const ActivateBox = ({ onDone }: { onDone: () => void }) => {
  const s = useP40State();
  const [code, setCode] = useState(s.act === "" ? "" : "K7Q2M-9XPD4-RV3HT-8WNC6-J5F");
  const [touched, setTouched] = useState(false);
  const empty = touched && code.trim() === "";
  return (
    <div className="bg-card flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-medium">Активировать лицензию</h2>
        <p className="text-muted-foreground text-xs">Данные и люди сохранятся.</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-invalid={s.act === "wrong" || empty}
          aria-label="Код активации"
          autoComplete="off"
          className="flex-1 font-mono tracking-wide"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXX"
          spellCheck={false}
          value={code}
        />
        <Button
          onClick={() => {
            setTouched(true);
            if (code.trim() !== "") onDone();
          }}
        >
          Активировать
        </Button>
      </div>
      {empty && <p className="text-destructive text-xs">Введите код.</p>}
      {s.act === "wrong" && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Код не найден</AlertTitle>
          <AlertDescription>Код введён неверно или заменён новым. Проверьте код или запросите новый у поставщика лицензии.</AlertDescription>
        </Alert>
      )}
      {s.act === "unpaid" && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Оплата не поступила</AlertTitle>
          <AlertDescription>Лицензия выдаётся после оплаты счёта. Когда оплата поступит, нажмите «Активировать» ещё раз.</AlertDescription>
        </Alert>
      )}
      <a className="text-muted-foreground hover:text-foreground w-fit text-xs underline underline-offset-2 transition-colors duration-150" href="#">
        Как купить
      </a>
    </div>
  );
};

// ── Выключенный сервер ──────────────────────────────────────────────────────────────────────────────────────────────

export const OffScreen = () => {
  const s = useP40State();
  const { say } = useProto();
  const r = OFF_REASONS[s.off];
  const [v, setV] = useState("");
  return (
    <ServerWindow bare title="Лицензия">
      <Center wide>
        <div className="flex flex-col items-start gap-3">
          <IconTile variant="frame">
            <ServerOff />
          </IconTile>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight">{r.title}</h1>
            <p className="text-muted-foreground">{r.detail}</p>
          </div>
        </div>
        <Rows>
          <Row label="Состояние">
            <Badge variant="destructive-light">Выключен</Badge>
          </Row>
          <Row label="Оплачено до">
            <span className="tabular-nums">{s.off === "unpaid" ? "30 ноября 2026" : s.off === "trial" ? "6 декабря 2026" : "31 декабря 2026"}</span>
          </Row>
          <Row label="Последняя связь с Metobe">
            <span className="tabular-nums">сегодня в 09:12</span>
          </Row>
          <Row label="Версия">
            <span className="tabular-nums">0.11.5</span>
          </Row>
        </Rows>
        <p className="text-muted-foreground">{r.hint}</p>
        {s.off === "trial" ? (
          <ActivateBox onDone={() => s.go("license", { act: "done", st: "trial" })} />
        ) : (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Новая лицензия или код активации</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input autoComplete="off" className="flex-1 font-mono" onChange={(e) => setV(e.target.value)} placeholder="Лицензия или код XXXXX-XXXXX-…" spellCheck={false} value={v} />
              <Button disabled={v.trim() === ""} onClick={() => say("Лицензия проверяется узлом")}>
                {s.off === "moved" ? "Активировать заново" : "Применить"}
              </Button>
            </div>
          </label>
        </div>
        )}
        <div>
          <Button onClick={() => say("Связь с узлом: проверка запущена")} variant="outline">
            <RefreshCw />
            Проверить связь с узлом
          </Button>
        </div>
      </Center>
      <NoteBar />
    </ServerWindow>
  );
};

// ── Обновления закончились ──────────────────────────────────────────────────────────────────────────────────────────

export const UpdatesScreen = () => {
  const s = useP40State();
  const u = UPDATES_ENDED;
  return (
    <ServerWindow bare title="Обновления">
      <Center wide>
        <div className="flex flex-col items-start gap-3">
          <IconTile variant="frame">
            <PackageOpen />
          </IconTile>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight">Образ {u.current} установлен в обход обновлений</h1>
            <p className="text-muted-foreground">Обновления по лицензии закончились {u.endedAt}</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-medium">Вернуться на версию {u.allowed}</h2>
              <p className="text-muted-foreground text-xs">Последняя версия, вышедшая до конца обновлений ({u.allowedReleased}).</p>
            </div>
            <ol className="text-muted-foreground list-decimal space-y-1 pl-4 text-xs">
              <li>
                Укажите версию {u.allowed} в переменной <code className="text-foreground font-mono">METOBE_IMAGE</code> в файле <code className="text-foreground font-mono">.env</code>.
              </li>
              <li>Перезапустите сервер. Данные не пострадают: проверка идёт до миграций.</li>
            </ol>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-medium">Продлить обновления</h2>
              <p className="text-muted-foreground text-xs">
                Ещё год с даты оплаты, до {u.renewTo}. Цена — в счёте.
              </p>
            </div>
            {s.renewed ? (
              <Alert variant="success">
                <AlertDescription>Счёт отправлен на почту для счетов. После оплаты сервер получит лицензию при ближайшей связи и запустится.</AlertDescription>
              </Alert>
            ) : (
              <div>
                <Button onClick={s.renew}>Продлить обновления</Button>
              </div>
            )}
          </div>
        </div>
      </Center>
      <NoteBar />
    </ServerWindow>
  );
};

// ── Настройки → Обновления ──────────────────────────────────────────────────────────────────────────────────────────

export const UpdatesSettingsScreen = () => {
  const s = useP40State();
  const { say } = useProto();
  const u = UPDATES_ENDED;
  const ok = s.upd === "ok";
  return (
    <ServerWindow active="updates-settings" title="Обновления">
      <Page>
        <SettingsHeader description="Версия сервера и доступные обновления." title="Обновления" />
        <Rows>
          <Row label="Текущая версия">
            <span className="tabular-nums">{PAID.version}</span>
          </Row>
          <Row
            hint={ok ? `Обновления по лицензии до ${UPDATES_OK_UNTIL}` : `Версия ${u.current} вышла после конца обновлений по лицензии (${u.endedAt})`}
            label={`Доступна версия ${u.current}`}
          >
            {ok ? (
              <Button onClick={() => say(`Обновление до ${u.current}: сервер скачает образ и перезапустится`)}>Обновить</Button>
            ) : s.renewed ? (
              <Badge variant="success-light">Счёт отправлен</Badge>
            ) : (
              <Button onClick={s.renew}>Продлить обновления</Button>
            )}
          </Row>
        </Rows>
        {!ok && s.renewed && (
          <Alert variant="success">
            <AlertDescription>Счёт на продление отправлен на почту для счетов. После оплаты сервер получит лицензию при ближайшей связи, и кнопка «Обновить» станет доступна.</AlertDescription>
          </Alert>
        )}
      </Page>
      <NoteBar />
    </ServerWindow>
  );
};

// ── Лицензия ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const LicenseScreen = ({ dialogOpen }: { dialogOpen?: boolean }) => {
  const s = useP40State();
  const humans = s.humans;
  const people = humans.filter((h) => h.status === "active").length;
  const invited = humans.filter((h) => h.status === "invited").length;
  const bought = s.seatsBought;
  const used = people + invited;
  const free = Math.max(0, bought - used);
  const { say } = useProto();
  const b = s.base;
  return (
    <ServerWindow active="license" title="Лицензия">
      <Page>
        <div className="flex flex-col gap-3 @md:flex-row @md:items-start @md:justify-between @md:gap-4">
          <SettingsHeader description="Состояние лицензии сервера, места и связь с Metobe." title="Лицензия" />
          <Button onClick={() => say(s.link ? "Связи по-прежнему нет" : "Связь с Metobe: лицензия получена")} variant="outline">
            <RefreshCw />
            Проверить сейчас
          </Button>
        </div>
        {s.act === "done" && s.base === PAID && (
          <Alert variant="success">
            <Check />
            <AlertTitle>Лицензия активирована</AlertTitle>
            <AlertDescription>Данные и люди сохранены. Пробная метка и жёсткие лимиты сняты, места и даты взяты из новой лицензии.</AlertDescription>
          </Alert>
        )}
        {s.trial && <ActivateBox onDone={() => s.setAct("done")} />}
        {s.trial && (
          <Alert variant="info">
            <Clock />
            <AlertTitle>Пробная лицензия: до 6 декабря 2026</AlertTitle>
            <AlertDescription>
              7 дней и 3 места. Лимиты на человека: 5 часов — {money(TRIAL_LIMITS.fiveHours)}, неделя — {money(TRIAL_LIMITS.week)}. Админ может ужесточить лимиты, ослабить нельзя.
            </AlertDescription>
          </Alert>
        )}
        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-4">
          <Tile hint={b.trial ? "пробная лицензия" : "сервер бессрочно"} label="Состояние" value={b.trial ? "Пробная" : "Работает"} />
          <Tile label="Места" value={`${used} из ${bought}`} />
          <Tile label="Оплачено до" value={b.paidUntil} />
          <Tile label="Обновления до" value={b.updatesUntil} />
        </div>
        <Section
          action={
            s.trial ? undefined : (
              <Button onClick={() => s.go("add")} size="sm">
                <Plus />
                Добавить места
              </Button>
            )
          }
          title="Места"
        >
          <Rows>
            <Row label="Куплено">
              <span className="tabular-nums">{bought}</span>
            </Row>
            <Row hint={`${people} ${plural(people, "человек", "человека", "человек")}, ${invited} ${plural(invited, "приглашение", "приглашения", "приглашений")} без ответа`} label="Занято">
              <span className="tabular-nums">{used}</span>
            </Row>
            <Row label="Свободно">
              <span className="tabular-nums">{free}</span>
            </Row>
          </Rows>
        </Section>
        <Section title="Связь с Metobe">
          <Rows>
            <Row hint="Сервер работает без связи до этой даты, потом выключается." label="Оплачено до">
              <span className="tabular-nums">{b.paidUntil}</span>
            </Row>
            <Row hint={b.trial ? "У пробной лицензии совпадает с «оплачено до»." : "Релизы, вышедшие не позже этой даты."} label="Обновления до">
              <span className="tabular-nums">{b.updatesUntil}</span>
            </Row>
            <Row hint="Раз в сутки, всегда от сервера к Metobe." label="Последняя связь с Metobe">
              <span className="tabular-nums">{s.link ? LINK_LAST_OK : b.lastContact}</span>
            </Row>
            <Row label="Версия сервера">
              <span className="tabular-nums">{b.version}</span>
            </Row>
          </Rows>
          <a className="text-muted-foreground hover:text-foreground w-fit text-xs underline underline-offset-2 transition-colors duration-150" href="#">
            Что сервер отправляет в Metobe
          </a>
        </Section>
      </Page>
      <AddSeatsDialog open={!!dialogOpen} />
      <NoteBar />
    </ServerWindow>
  );
};

// ── Добавить места ──────────────────────────────────────────────────────────────────────────────────────────────────

const AddSeatsDialog = ({ open }: { open: boolean }) => {
  const s = useP40State();
  const [n, setN] = useState(3);
  const bought = s.seatsBought;
  const close = () => s.go("license");
  return (
    <Dialog onOpenChange={(o) => !o && close()} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Добавить места</DialogTitle>
          <DialogDescription>Одна цена за место, без тарифов. Цена — в счёте. Новый человек входит сразу.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Сколько мест добавить</span>
          <div className="flex items-center gap-1">
            <Button aria-label="Меньше" disabled={n <= 1} onClick={() => setN(n - 1)} size="icon-sm" variant="outline">
              <Minus />
            </Button>
            <Input
              aria-label="Число мест"
              className="h-7 w-14 text-center tabular-nums"
              inputMode="numeric"
              onChange={(e) => setN(Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, "")) || 1)))}
              value={n}
            />
            <Button aria-label="Больше" onClick={() => setN(n + 1)} size="icon-sm" variant="outline">
              <Plus />
            </Button>
          </div>
        </div>
        <div className="divide-y rounded-lg border text-sm">
          <Line label="Мест сейчас → станет" value={`${bought} → ${bought + n}`} />
          <Line hint={`${DAYS_LEFT} из ${DAYS_IN_MONTH} дней ${MONTH}`} label="Доплата за остаток месяца" value="В следующем счёте" />
          <Line hint={`С 1 января: ${bought + n} ${plural(bought + n, "место", "места", "мест")}`} label="Дальше" value="Цена — в счёте" />
        </div>
        {s.link && <p className="text-destructive text-xs">Нет связи с Metobe: места докупить нельзя, цена недоступна.</p>}
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Отмена
          </Button>
          <Button
            disabled={s.link}
            onClick={() => {
              s.addSeats(n);
              close();
            }}
          >
            Добавить {n} {plural(n, "место", "места", "мест")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Line = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="flex items-start justify-between gap-4 px-3 py-2.5">
    <span className="flex min-w-0 flex-col">
      <span>{label}</span>
      {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
    </span>
    <span className="shrink-0 font-medium tabular-nums">{value}</span>
  </div>
);

// ── Люди ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const StatusCell = ({ h, pending }: { h: Human; pending: boolean }) => {
  if (h.status === "invited") return <Badge variant="outline">Приглашён</Badge>;
  if (h.status === "off")
    return (
      <span className="flex flex-col gap-0.5">
        <Badge className="w-fit" variant="warning-light">
          Отключён
        </Badge>
        <span className="text-muted-foreground text-xs">Место свободно, его можно отдать другому</span>
      </span>
    );
  if (pending) return <Badge variant="info-light">Почта меняется</Badge>;
  return <Badge variant="success-light">Включён</Badge>;
};

export const PeopleScreen = () => {
  const s = useP40State();
  const phone = usePhone();
  const { say } = useProto();
  const humans = s.humans;
  const people = humans.filter((h) => h.status === "active").length;
  const invited = humans.filter((h) => h.status === "invited").length;
  const used = people + invited;
  const bought = s.seatsBought;
  const effectiveBought = s.pl === "full" ? used : bought;
  const free = effectiveBought - used;
  const who = humans.find((h) => h.id === s.who);
  return (
    <ServerWindow active="people" title="Люди">
      <Page>
        <div className="flex items-start justify-between gap-4">
          <SettingsHeader description="Люди с местами и приглашения. Занято мест: людей и приглашений без ответа." title="Люди" />
          <Button disabled={free <= 0} onClick={() => say("Приглашение: как в P37, здесь не рисуется")}>
            <UserPlus />
            {!phone && "Пригласить"}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Tile label="Занято" value={`${used} из ${effectiveBought}`} />
          <Tile label="Свободно" value={free} />
        </div>
        {free <= 0 && (
          <Alert variant="warning">
            <TriangleAlert />
            <AlertTitle>Свободных мест нет</AlertTitle>
            <AlertDescription>
              Все места заняты. Отключите человека, чтобы освободить место, или добавьте места.
              <span className="mt-2 flex gap-2">
                <Button onClick={() => s.go("add")} size="sm" variant="outline">
                  Добавить места
                </Button>
              </span>
            </AlertDescription>
          </Alert>
        )}
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2 [&_th]:font-normal">
            <thead className="text-muted-foreground bg-muted/40 text-left text-xs">
              <tr>
                <th>Человек</th>
                {!phone && <th>Роль</th>}
                <th>Статус</th>
                {!phone && <th>Место с</th>}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {humans.map((h) => (
                <tr key={h.id}>
                  <td>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium">{h.name}</span>
                      <span className="text-muted-foreground truncate text-xs">{h.email}</span>
                    </span>
                  </td>
                  {!phone && <td className="text-muted-foreground">{ROLE_LABEL[h.role]}</td>}
                  <td>
                    <StatusCell h={h} pending={s.pendingMail.includes(h.id)} />
                  </td>
                  {!phone && <td className="text-muted-foreground whitespace-nowrap tabular-nums">{h.since}</td>}
                  <td className="text-right">
                    {h.status !== "off" && (
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button aria-label={`Действия: ${h.name === "—" ? h.email : h.name}`} size="icon-sm" variant="ghost" />}>
                          <Ellipsis />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => s.setDlg("email", h.id)}>Сменить почту</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => say(h.status === "invited" ? "Приглашение отозвано, место освободится при связи" : "Человек отключён, место освободится при связи с узлом")}>
                            {h.status === "invited" ? "Отозвать приглашение" : "Отключить"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Page>
      <EmailDialog who={who} />
      <NoteBar />
    </ServerWindow>
  );
};

const EmailDialog = ({ who }: { who?: Human }) => {
  const s = useP40State();
  const [v, setV] = useState("");
  const open = s.dlg === "email" && !!who;
  const close = () => s.setDlg("");
  const bad = v !== "" && !/^\S+@\S+\.\S+$/.test(v);
  return (
    <Dialog
      onOpenChange={(o) => {
        if (!o) {
          close();
          setV("");
        }
      }}
      open={open}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Сменить почту</DialogTitle>
          <DialogDescription>
            {who && who.name !== "—" ? `${who.name}, ` : ""}
            сейчас {who?.email}
          </DialogDescription>
        </DialogHeader>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Новая почта</span>
          <Input aria-invalid={bad} autoComplete="off" inputMode="email" onChange={(e) => setV(e.target.value)} placeholder="name@company.example" value={v} />
          {bad && <span className="text-destructive text-xs">Проверьте адрес.</span>}
        </label>
        <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-4 text-xs">
          <li>Место остаётся за этим человеком.</li>
          <li>Новая почта начнёт действовать после новой лицензии от узла. Без связи с узлом почту сменить нельзя.</li>
        </ul>
        <DialogFooter>
          <Button onClick={close} variant="outline">
            Отмена
          </Button>
          <Button
            disabled={v === "" || bad}
            onClick={() => {
              if (who) s.changeEmail(who, v);
              setV("");
              close();
            }}
          >
            Сменить почту
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

