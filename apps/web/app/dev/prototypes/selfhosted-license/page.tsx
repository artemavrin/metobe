"use client";

import { cn } from "@metobe/ui/lib/utils";

import { Picker } from "../_shared/picker";
import { Params, ProtoProvider, useProto } from "../memory/frame";
import { BillsScreen, ClientScreen, ClientsScreen } from "./cloud";
import { CodeScreen, LicenseScreen, OffScreen, PeopleScreen, UpdatesScreen, UpdatesSettingsScreen } from "./server";
import { P40Provider, useP40State } from "./state";

// P40 · лицензия и главный узел (D49, ORGS-PLAN §14, ARCHITECTURE §21), светлая тема, моковые данные. Сервер клиента:
// ввод кода, «Лицензия», выключенный сервер с причиной, «Обновления закончились», «Добавить места», «Люди» (место
// смена почты). Раздел суперюзера: клиенты self-hosted и карточка клиента, счета.
// Всё в адресе: `scr=code|license|off|updates|updates-settings|add|people|clients|client|bills`, `upd=ended|ok` (настройки обновлений), `st=paid|trial` (лицензия) и `act=wrong|unpaid|done` (активация обычной лицензии вместо пробной),
// `why=unpaid|moved|revoked|trial` (выключен), `cs=empty|wrong|unpaid|move|wait` (экран кода), `pl=free|full` (люди),
// `lk=ok|down` (нет связи с Metobe), `lw=net|dns|tls|proxy|node` (причина), `ld=30|5|0` (дней до «оплачено до»), `pr=next` (цена места изменится),
// `c=<клиент>` и `dlg=code|trial|move` (карточка), `dlg=pay&who=<id>` (счета),
// `dlg=email&who=<id>` (люди); телефон — `sz=phone`. Все числа и даты выдуманы; «сегодня» — 2 декабря 2026.

const Screen = () => {
  const s = useP40State();
  switch (s.scr) {
    case "code":
      return <CodeScreen />;
    case "off":
      return <OffScreen />;
    case "updates":
      return <UpdatesScreen />;
    case "updates-settings":
      return <UpdatesSettingsScreen />;
    case "add":
      return <LicenseScreen dialogOpen />;
    case "people":
      return <PeopleScreen />;
    case "clients":
      return <ClientsScreen />;
    case "client":
      return <ClientScreen />;
    case "bills":
      return <BillsScreen />;
    default:
      return <LicenseScreen />;
  }
};

const CLOUD: [string, string][] = [
  ["clients", "клиенты"],
  ["client", "клиент"],
  ["bills", "счета"],
];

const ParamRows = () => {
  const { knobs, setKnob } = useProto();
  const scr = knobs.scr ?? "license";
  const rows: [string, string, [string, string][]][] = [
    [
      "scr",
      "сервер",
      [
        ["code", "код"],
        ["license", "лицензия"],
        ["add", "места"],
        ["people", "люди"],
        ["off", "выключен"],
        ["updates", "стоп"],
        ["updates-settings", "настройки"],
      ],
    ],
  ];
  if (scr === "code") {
    rows.push(["cs", "код", [["empty", "пусто"], ["wrong", "неверный"], ["unpaid", "не оплачено"], ["move", "перенос"], ["wait", "ждёт"]]]);
  }
  if (scr === "license" || scr === "add") {
    rows.push(["st", "лицензия", [["paid", "обычная"], ["trial", "пробная"]]]);
    if (knobs.st === "trial") rows.push(["act", "активация", [["", "нет"], ["wrong", "неверный"], ["unpaid", "не оплачено"], ["done", "готово"]]]);
  }
  if (["license", "add", "people", "updates-settings", "code"].includes(scr)) {
    rows.push(["lk", "связь", [["ok", "есть"], ["down", "нет"]]]);
    if (knobs.lk === "down") {
      rows.push(["lw", "причина", [["net", "нет доступа"], ["dns", "DNS"], ["tls", "сертификат"], ["proxy", "прокси"], ["node", "ошибка Metobe"]]]);
      if (scr !== "code") rows.push(["ld", "до срока", [["30", "30 дней"], ["5", "5 дней"], ["0", "сутки"]]]);
    }
    if (scr !== "code") rows.push(["pr", "цена места", [["", "прежняя"], ["next", "изменится"]]]);
  }
  if (scr === "off") rows.push(["why", "причина", [["unpaid", "не оплачено"], ["moved", "перенесён"], ["revoked", "отозван"], ["trial", "пробная"]]]);
  if (scr === "updates-settings") rows.push(["upd", "обновления", [["ended", "закончились"], ["ok", "действуют"]]]);
  if (scr === "people") rows.push(["pl", "места", [["free", "есть свободное"], ["full", "мест нет"]]]);
  if (scr === "client") {
    rows.push([
      "c",
      "клиент",
      [
        ["primer", "Пример"],
        ["obrazets", "Образец"],
        ["etalon", "Эталон"],
        ["testov", "Тестов"],
        ["maket", "Макет"],
        ["shablon", "Шаблон"],
        ["osnova", "Основа"],
        ["zagotovka", "Заготовка"],
      ],
    ]);
  }
  return (
    <>
      <Params rows={rows} />
      <div className="flex items-center justify-between gap-4">
        <span>суперюзер</span>
        <div className="flex gap-1">
          {CLOUD.map(([value, text]) => (
            <button
              aria-pressed={knobs.scr === value}
              className={cn("rounded-full px-2.5 py-1 transition-colors duration-150", knobs.scr === value ? "bg-white/15 text-white" : "text-white/55 hover:text-white/85")}
              key={value}
              onClick={() => setKnob("scr", value)}
              type="button"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

const SelfHostedLicensePage = () => (
  <ProtoProvider defaults={{ ld: "30", lk: "ok", lw: "net", pr: "", c: "primer", act: "", cs: "empty", upd: "ended", dlg: "", pl: "free", scr: "license", st: "paid", who: "", why: "unpaid" }}>
    <P40Provider>
      <Picker params={<ParamRows />} variants={[{ Component: Screen, name: "Экраны" }]} />
    </P40Provider>
  </ProtoProvider>
);

export default SelfHostedLicensePage;
