"use client";

import { CalendarClock, Check, Send } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { Card, ModelSays, Scene, Stage, Step } from "@/components/scenes";
import type { SceneId } from "@/content/site";

// The live first screen's conversation: the four scenes, and the steps that follow them. Each reply knows the
// question that leads to it, the words that ask for it, when it has finished playing, the next steps it offers and
// the toast it ends with. One thing leads to the next — a report becomes a weekly task, a promise a reminder, an
// answer a letter — which is what working with Metobe is like. Scripted: no model runs on the landing page; a question
// nothing here answers is answered with the request for access. The data is invented.

export type ReplyId =
  | SceneId
  | "compare"
  | "digest"
  | "draft"
  | "lead"
  | "remind"
  | "send"
  | "summary"
  | "weekly";

interface Reply {
  /** The chip that asks for it. */
  chip: string;
  /** The words of the question, as the person sends them. */
  ask: string;
  /** Typed words that lead here when this reply is on offer. */
  match?: RegExp;
  /** When the reply has played out, ms from its start: then come its next steps and its toast. */
  done: number;
  next: readonly ReplyId[];
  toast?: { title: string; description: string };
}

export const REPLIES: Record<ReplyId, Reply> = {
  compare: {
    ask: "Сравни с октябрём",
    chip: "Сравни с октябрём",
    done: 2600,
    match: /октябр|сравни|прошл/iu,
    next: ["weekly", "summary"],
  },
  digest: {
    ask: "Покажи сегодняшнюю сводку",
    chip: "Сводка за сегодня",
    done: 2300,
    match: /сегодня|покажи|сводк/iu,
    next: ["summary"],
  },
  draft: {
    ask: "Набросай ответ Дмитрию по смете",
    chip: "Ответ Дмитрию",
    done: 2300,
    match: /дмитри|смет|набросай|ответ|черновик/iu,
    next: ["send"],
  },
  guard: {
    ask: "Напиши Ивану Петрову про счёт №4471",
    chip: "Письмо по счёту",
    done: 3000,
    next: ["send"],
    toast: {
      description: "Телефон и почта клиента не ушли в модель",
      title: "Письмо готово к отправке",
    },
  },
  lead: { ask: "", chip: "", done: 0, next: [] },
  memory: {
    ask: "Что я обещал на этой неделе?",
    chip: "Что я обещал",
    done: 2300,
    next: ["remind", "draft"],
  },
  remind: {
    ask: "Напомни Ольге про договор в пятницу в 10:00",
    chip: "Напомни Ольге в пятницу",
    done: 1700,
    match: /напомни|ольг|пятниц/iu,
    next: ["draft"],
    toast: {
      description: "Договор для Ольги Смирновой",
      title: "Напомню в пятницу в 10:00",
    },
  },
  report: {
    ask: "Как шли продажи по регионам в ноябре?",
    chip: "Продажи за ноябрь",
    done: 3300,
    next: ["compare", "weekly"],
    toast: {
      description: "Обновлять можно по расписанию",
      title: "Отчёт сохранён",
    },
  },
  send: {
    ask: "Отправляй",
    chip: "Отправляй",
    done: 1000,
    match: /отправ|шли|давай/iu,
    next: [],
    toast: {
      description: "Ушло от вашего имени, после вашего «да»",
      title: "Отправлено",
    },
  },
  summary: {
    ask: "Напиши короткий итог для Олега",
    chip: "Итог для Олега",
    done: 2300,
    match: /итог|олег|коротк|руководител/iu,
    next: ["send"],
  },
  task: {
    ask: "Каждый будний день в 9:00 присылай сводку новых заявок",
    chip: "Сводка каждое утро",
    done: 2500,
    next: ["digest"],
    toast: {
      description: "Итог придёт на почту",
      title: "Задача создана · будни, 9:00",
    },
  },
  weekly: {
    ask: "Присылай этот отчёт каждый понедельник в 9:00",
    chip: "Присылай по понедельникам",
    done: 2000,
    match: /понедельник|каждую неделю|еженедел|присылай|расписан/iu,
    next: ["summary"],
    toast: {
      description: "Первый отчёт — 8 декабря",
      title: "Задача создана · пн, 9:00",
    },
  },
};

const fmt = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1 });

const COMPARE = [
  { delta: 12, name: "Москва", nov: 18.4 },
  { delta: 4, name: "Санкт-Петербург", nov: 9.7 },
  { delta: -3, name: "Казань", nov: 6.2 },
  { delta: 9, name: "Екатеринбург", nov: 5.1 },
] as const;

const CompareReply = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <Step done={700}>Запросил октябрь в CRM</Step>
      </ModelSays>
    </Stage>
    <Stage delay={1000}>
      <ModelSays>
        <Card className="p-0">
          <div className="text-muted-foreground grid grid-cols-[1fr_4rem_4rem] gap-2 border-b px-3.5 py-2 text-xs">
            <span>Регион</span>
            <span className="text-right">Ноябрь</span>
            <span className="text-right">к октябрю</span>
          </div>
          <ul className="divide-y text-[13px]">
            {COMPARE.map((r, i) => (
              <Stage delay={1150 + i * 120} key={r.name}>
                <li className="grid grid-cols-[1fr_4rem_4rem] gap-2 px-3.5 py-2">
                  <span className="truncate">{r.name}</span>
                  <span className="text-right tabular-nums">
                    {fmt.format(r.nov)}
                  </span>
                  <span
                    className={
                      r.delta < 0
                        ? "text-right text-red-600 tabular-nums dark:text-red-400"
                        : "text-right text-emerald-600 tabular-nums dark:text-emerald-400"
                    }
                  >
                    {r.delta > 0 ? "+" : "−"}
                    {Math.abs(r.delta)}%
                  </span>
                </li>
              </Stage>
            ))}
          </ul>
        </Card>
      </ModelSays>
    </Stage>
    <Stage delay={1900}>
      <ModelSays>
        <p>
          Рост в трёх регионах из четырёх, всего +8%. Казань просела: две сделки
          перенесли на декабрь.
        </p>
      </ModelSays>
    </Stage>
  </>
);

/** A task card, as the product shows one it has just made. */
const TaskCard = ({
  title,
  when,
  next,
}: {
  title: string;
  when: string;
  next: string;
}) => (
  <Card className="flex items-start gap-3">
    <span className="bg-primary/10 text-primary inline-flex size-8 shrink-0 items-center justify-center rounded-lg">
      <CalendarClock className="size-4" />
    </span>
    <div className="min-w-0 text-[13px]">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground">{when}</p>
      <p className="text-muted-foreground mt-1.5 text-xs">{next}</p>
    </div>
  </Card>
);

const WeeklyReply = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <Step done={600}>Создаю задачу</Step>
      </ModelSays>
    </Stage>
    <Stage delay={900}>
      <ModelSays>
        <TaskCard
          next="Следующий запуск — понедельник, 8 декабря"
          title="Продажи по регионам"
          when="Каждый понедельник в 9:00 · итог на почту"
        />
        <p>Если цифры не изменятся, промолчу.</p>
      </ModelSays>
    </Stage>
  </>
);

/** A message drafted for someone, waiting for the person's «yes». */
const Draft = ({
  to,
  via,
  children,
}: {
  to: string;
  via: string;
  children: ReactNode;
}) => (
  <Card className="text-[13px] leading-relaxed">
    <p className="text-muted-foreground">
      Кому: <span className="text-foreground">{to}</span> · {via}
    </p>
    <div className="mt-2 space-y-2">{children}</div>
    <div aria-hidden className="mt-3 flex gap-1.5">
      <span className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs">
        <Send className="size-3" />
        Отправить
      </span>
      <span className="rounded-md border px-2 py-1 text-xs">Изменить</span>
    </div>
  </Card>
);

const SummaryReply = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <Step done={600}>Собираю итог из отчёта</Step>
      </ModelSays>
    </Stage>
    <Stage delay={900}>
      <ModelSays>
        <Draft to="Олег Белов" via="Telegram">
          <p>
            Олег, продажи за ноябрь — 39,4 млн ₽, +8% к октябрю. Москва даёт
            почти половину. Казань просела из-за двух перенесённых сделок, держу
            на контроле.
          </p>
        </Draft>
        <p className="text-muted-foreground text-[13px]">
          Отправлю, когда скажете.
        </p>
      </ModelSays>
    </Stage>
  </>
);

const DraftReply = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <Step done={600}>Нашёл письмо Дмитрия и смету</Step>
      </ModelSays>
    </Stage>
    <Stage delay={900}>
      <ModelSays>
        <Draft to="Дмитрий Орлов" via="почта">
          <p>
            Дмитрий, добрый день! Смету посмотрели: по монтажу всё сходится, по
            материалам просим пересчитать позиции 4 и 7. Ответ дадим до среды.
          </p>
        </Draft>
      </ModelSays>
    </Stage>
  </>
);

const RemindReply = () => (
  <Stage delay={0}>
    <ModelSays>
      <Card className="flex items-center gap-3 text-[13px]">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <CalendarClock className="size-4" />
        </span>
        <div>
          <p className="font-medium">Отправить договор Ольге Смирновой</p>
          <p className="text-muted-foreground">Пятница, 10:00</p>
        </div>
      </Card>
      <p>Напомню в пятницу утром и приложу последнюю версию договора.</p>
    </ModelSays>
  </Stage>
);

const DIGEST = [
  { firm: "ООО «Север»", sum: "1,2 млн ₽", what: "поставка оборудования" },
  { firm: "«Лента-Сервис»", sum: "640 тыс. ₽", what: "обслуживание на год" },
  { firm: "ИП Захаров", sum: "310 тыс. ₽", what: "срочный монтаж" },
] as const;

const DigestReply = () => (
  <>
    <Stage delay={0}>
      <ModelSays>
        <p>12 новых заявок за ночь. Три горячие:</p>
      </ModelSays>
    </Stage>
    <Stage delay={500}>
      <ModelSays>
        <Card className="p-0">
          <ul className="divide-y text-[13px]">
            {DIGEST.map((d, i) => (
              <Stage delay={650 + i * 150} key={d.firm}>
                <li className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium">{d.firm}</span>
                    <span className="text-muted-foreground"> · {d.what}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{d.sum}</span>
                </li>
              </Stage>
            ))}
          </ul>
        </Card>
      </ModelSays>
    </Stage>
    <Stage delay={1600}>
      <ModelSays>
        <p>«Северу» обещали ответ сегодня до 12:00.</p>
      </ModelSays>
    </Stage>
  </>
);

const SendReply = () => (
  <Stage delay={0}>
    <ModelSays>
      <p className="flex items-center gap-1.5">
        <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
        Отправил. Текст мой, решение ваше.
      </p>
    </ModelSays>
  </Stage>
);

/** The reply's body; the question above it is drawn by the chat. */
export const ReplyBody = ({ id }: { id: Exclude<ReplyId, "lead"> }) => {
  switch (id) {
    case "compare": {
      return <CompareReply />;
    }
    case "weekly": {
      return <WeeklyReply />;
    }
    case "summary": {
      return <SummaryReply />;
    }
    case "draft": {
      return <DraftReply />;
    }
    case "remind": {
      return <RemindReply />;
    }
    case "digest": {
      return <DigestReply />;
    }
    case "send": {
      return <SendReply />;
    }
    default: {
      return <Scene ask={false} id={id} />;
    }
  }
};

/** How long a stagger step is in the chips under an answer. */
export const chipDelay = (i: number) =>
  ({ animationDelay: `${i * 60}ms` }) as CSSProperties;
