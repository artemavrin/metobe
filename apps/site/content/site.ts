// Every word of the page that is not in a component. One file, so the words can move to next-intl as they are.

export const NAV = [
  { href: "#product", label: "Продукт" },
  { href: "#data", label: "Данные" },
  { href: "#plans", label: "Тарифы" },
  { href: "#faq", label: "Вопросы" },
] as const;

/** The public sales address: the footer and the line under a request that could not be sent. */
export const CONTACT_EMAIL = "ai@kaminsoft.ru";

/**
 * The first heading, over the live composer. The idea behind the name — a person at their best, not only at work,
 * with Metobe beside them — is never spelled out: the sentence is about the person, not the AI, and not about a single
 * feature. Candidates while one is chosen; /lab/<id> shows each, / shows the first.
 */
export const HERO_OPTIONS = [
  { id: "a", label: "На что вы способны", title: "Всё, на что вы способны" },
  { id: "b", label: "Хватает на всё", title: "Вас хватает на всё" },
  { id: "c", label: "Всё получается", title: "С вами всё получается" },
  { id: "d", label: "С которым вы лучше", title: "ИИ, с которым вы лучше" },
  { id: "e", label: "Успеваете всё", title: "Вы успеваете всё" },
  { id: "f", label: "Только лучше", title: "Вы, только лучше" },
] as const;

export type HeroOption = (typeof HERO_OPTIONS)[number];

export const HERO = {
  note: "Покажем Metobe на ваших задачах и откроем пробный доступ",
} as const;

/**
 * The live first screen: the product's own empty chat. Questions are in the first person — the person asking is the
 * one who gets better at their work, which is the whole idea, never said aloud.
 */
export const LIVE = {
  composer: "Спросите Metobe",
  composerChat: "Спросите ещё что-нибудь",
  /** What the composer types by itself while it waits; Enter asks the one on show. */
  ghost: [
    "Как шли продажи по регионам в ноябре?",
    "Что я обещал на этой неделе?",
    "Каждое утро присылай сводку новых заявок",
    "Подготовь меня к встрече с «Вектором»",
  ],
  lead: "Это лучше показать на ваших данных. Оставьте рабочую почту — откроем пробный доступ для команды.",
  newChat: "Новый чат",
  note: "Это интерфейс Metobe. Данные в примерах выдуманные.",
  sub: "Metobe — ИИ-рабочее место для всей команды. Попробуйте прямо здесь.",
  suggestions: [
    {
      chip: "Продажи за ноябрь",
      scene: "report",
      text: "Как шли продажи по регионам в ноябре?",
    },
    {
      chip: "Что я обещал",
      scene: "memory",
      text: "Что я обещал на этой неделе?",
    },
    {
      chip: "Сводка каждое утро",
      scene: "task",
      text: "Каждый будний день в 9:00 присылай сводку новых заявок",
    },
    {
      chip: "Письмо по счёту",
      scene: "guard",
      text: "Напиши Ивану Петрову про счёт №4471",
    },
  ],
} as const;

/**
 * The far side of the black hole (components/sky/black-hole.tsx), word for word from the product
 * (packages/i18n/messages/ru.json, chat.beyond): one of the lines about rest, a new one each time.
 */
export const BEYOND: {
  back: string;
  eyebrow: string;
  rest: { head: [string, string]; lines: [string, string, string] }[];
} = {
  back: "Новый чат",
  eyebrow: "За горизонтом событий",
  rest: [
    {
      head: ["Всё успеть невозможно.", "И не нужно."],
      lines: [
        "Список дел не кончится никогда, а этот вечер — да.",
        "Даже звёзды не спешат — они горят миллиарды лет.",
        "Сделайте паузу. Всё важное дождётся вас.",
      ],
    },
    {
      head: ["Даже Земле", "нужна ночь."],
      lines: [
        "Половину каждых суток планета проводит в темноте.",
        "И каждое утро всё равно наступает вовремя.",
        "Закройте ноутбук. Завтра будет новый рассвет.",
      ],
    },
    {
      head: ["Вселенная не спешит.", "Вам тоже можно."],
      lines: [
        "Ей 13,8 миллиарда лет, и она всё ещё в процессе.",
        "Лучшее в ней складывалось медленно.",
        "Отдохните — задачи никуда не улетят.",
      ],
    },
    {
      head: ["Звёзды горят веками,", "потому что не сгорают за день."],
      lines: [
        "Темп важнее рывка.",
        "Выдохните, налейте чаю, посмотрите в окно.",
        "Вернётесь — и всё пойдёт быстрее.",
      ],
    },
  ],
};

/** The toast that follows each answer, as the product would send it. */
export const LIVE_TOASTS: Record<
  SceneId,
  { description: string; title: string }
> = {
  guard: {
    description: "Телефон и почта клиента не ушли в модель",
    title: "Письмо готово к отправке",
  },
  memory: {
    description: "Договор для Ольги Смирновой",
    title: "Напомню в пятницу в 10:00",
  },
  report: {
    description: "Обновлять можно по расписанию",
    title: "Отчёт сохранён",
  },
  task: {
    description: "Итог придёт на почту",
    title: "Задача создана · будни, 9:00",
  },
};

export const HERO_FACTS = [
  "Облако в России или ваш сервер",
  "Модели на ваш выбор",
  "Чаты не видит даже админ",
] as const;

export const MODELS_LABEL = "Работает с моделями, которые выберете вы";

export const PRODUCT = {
  note: "Сцены — из настоящего интерфейса, данные в примерах выдуманные.",
} as const;

export type SceneId = "report" | "task" | "memory" | "guard";

export const SCENES: readonly {
  id: SceneId;
  chat: string;
  text: string;
  title: string;
}[] = [
  {
    chat: "Продажи по регионам",
    id: "report",
    text: "Спросите словами — получите график и таблицу из живых данных.",
    title: "Отчёт с графиком",
  },
  {
    chat: "Сводка новых заявок",
    id: "task",
    text: "Поручение запускается само. Если нового нет — не беспокоит.",
    title: "Задача каждое утро",
  },
  {
    chat: "Что не упустить",
    id: "memory",
    text: "Помнит обещания и людей из разговоров и подсказывает, что сделать.",
    title: "Память о делах",
  },
  {
    chat: "Письмо по счёту",
    id: "guard",
    text: "Имена и телефоны прячутся до отправки в модель. В ответе — настоящие.",
    title: "Что ушло в модель",
  },
];

export const FEATURES = {
  items: [
    {
      icon: "chart",
      text: "Модель строит график и таблицу из ответа инструмента — цифры не переписаны и не придуманы.",
      title: "Графики по живым данным",
    },
    {
      icon: "memory",
      text: "Помнит людей, обещания и проекты из разговоров и почты. Утром подскажет, что не упустить.",
      title: "Память",
    },
    {
      icon: "task",
      text: "Поручение запускается само, итог — на странице задачи и на почте. Если нового нет, молчит.",
      title: "Задачи по расписанию",
    },
    {
      icon: "plug",
      text: "Подключите CRM, базу знаний и трекер. Скиллы закрепляют, как команда делает типовую работу.",
      title: "MCP и скиллы",
    },
    {
      icon: "code",
      text: "Модель запускает код: считает, сводит таблицы, собирает файлы.",
      title: "Песочница",
    },
    {
      icon: "mail",
      text: "Письма — с вашего подтверждения, напоминания — там, где вы их увидите.",
      title: "Почта и Telegram",
    },
  ],
  text: "Не только чат: Metobe работает с данными компании, помнит дела и делает работу по расписанию.",
  title: "Что умеет Metobe",
} as const;

export const DATA = {
  maskNote: "В ответе — снова настоящие значения.",
  masks: [
    { kind: "Имя", masked: "[Человек 1]", raw: "Иван Петров" },
    { kind: "Телефон", masked: "[Телефон 1]", raw: "+7 912 345-67-89" },
    { kind: "Почта", masked: "[Почта 1]", raw: "petrov@acme.ru" },
    { kind: "Документ", masked: "[Документ 1]", raw: "паспорт 4510 123456" },
    { kind: "Адрес", masked: "[Адрес 1]", raw: "ул. Садовая, 12" },
    { kind: "Счёт", masked: "[Счёт 1]", raw: "40702 810 9 0000 0012345" },
  ],
  points: [
    "Облако — на серверах в России. Со своим сервером всё хранится у вас, ключи моделей — ваши.",
    "Перед отправкой во внешнюю модель Metobe прячет персональные данные, а в ответ возвращает настоящие.",
    "У каждого ответа можно открыть, что именно ушло в модель.",
    "Тексты памяти хранятся зашифрованными.",
    "Чаты людей админ не видит.",
  ],
  text: "Что уходит в модель, видно у каждого ответа.",
  title: "Данные под контролем",
} as const;

export const ADMIN = {
  people: [
    { initials: "АК", name: "Анна Ковалёва", share: 62 },
    { initials: "ДО", name: "Дмитрий Орлов", share: 38 },
    { initials: "ОС", name: "Ольга Смирнова", share: 84 },
    { initials: "ИС", name: "Илья Соколов", share: 12 },
  ],
  points: [
    "Лимиты для каждого человека.",
    "Расход команды по периодам.",
    "Вход по домену компании и приглашения.",
    "Какие модели и подключения доступны людям.",
    "Чаты людей админ не видит — только расход и лимиты.",
  ],
  text: "Админ настраивает доступ и видит расход, а люди просто работают.",
  title: "Команда под присмотром — без микроменеджмента",
  weeks: [
    { label: "1–7", value: 46 },
    { label: "8–14", value: 58 },
    { label: "15–21", value: 71 },
    { label: "22–30", value: 64 },
  ],
} as const;

export const ROLES = {
  items: [
    {
      ask: "Что горит сегодня?",
      result:
        "Утренняя сводка: что обещали клиентам, что горит, на что ответить.",
      role: "Руководитель",
    },
    {
      ask: "Напиши письмо по итогам встречи",
      result: "Письмо за минуту: что обсуждали и к какому сроку.",
      role: "Продажи",
    },
    {
      ask: "Ответь клиенту про возврат",
      result: "Ответ по базе знаний, с проверкой в CRM.",
      role: "Поддержка",
    },
    {
      ask: "Выручка по неделям — файлом",
      result: "График по живым данным и таблица файлом.",
      role: "Аналитик",
    },
  ],
  text: "Четыре роли — четыре обычные задачи.",
  title: "Каждому — своя работа",
} as const;

export const PLANS = {
  items: [
    {
      hosting: "cloud",
      points: [
        "Сервер в России, ключи моделей — наши",
        "Места на месяц, у каждого места свой тариф",
        "Обновления ставим мы",
        "Оплата по счёту",
      ],
      text: "Начать быстро: всё уже работает, остаётся пригласить команду.",
      title: "Облако",
    },
    {
      hosting: "self",
      points: [
        "Ваш сервер и ваши ключи моделей",
        "Лицензия бессрочная, места — помесячно по одной цене",
        "Обновления — год с покупки",
        "Лимиты задаёт ваш админ",
      ],
      text: "Всё хранится у вас: чаты, файлы и память — на вашем сервере.",
      title: "Свой сервер",
    },
  ],
  note: "Пробный доступ откроем после заявки. Для своего сервера — 7 дней на 3 места.",
  text: "Два способа работать с Metobe. Цену назовём под вашу команду.",
  title: "Тарифы",
} as const;

export const FAQ = {
  items: [
    {
      a: "В облаке — на нашем сервере в России. Со своим сервером — у вас.",
      q: "Где хранятся наши данные?",
    },
    {
      a: "Да: любой OpenAI-совместимый источник, в том числе Ollama, vLLM и LM Studio на своём железе.",
      q: "Можно подключить свои или локальные модели?",
    },
    { a: "По счёту, места — помесячно.", q: "Как платить?" },
    {
      a: "Да: после заявки откроем пробный доступ. Для своего сервера — 7 дней на 3 места.",
      q: "Есть пробный период?",
    },
    {
      a: "Нет. Админ видит расход и лимиты команды и решает, какие модели и подключения доступны людям.",
      q: "Видит ли админ наши чаты?",
    },
    {
      a: "Одна команда в терминале, первый ответ — через пару минут.",
      q: "Долго ли ставить свой сервер?",
    },
  ],
  title: "Вопросы",
} as const;

export const FINAL = {
  text: "Оставьте рабочую почту — покажем Metobe на ваших задачах и откроем пробный доступ.",
  title: "Попробуйте Metobe с командой",
} as const;

export const PRICE_DIALOG = {
  text: "Назовём цену под вашу команду. Начните с рабочей почты.",
  title: "Узнать цену",
} as const;

export const MANIFESTO = {
  label: "Идея",
  tenets: [
    {
      label: "Источники",
      text: "Каждый факт в памяти ведёт к сообщению, из которого он взят.",
    },
    {
      label: "Контроль",
      text: "Модели, лимиты и доступы выбирает ваш админ, а не мы.",
    },
    {
      label: "Согласие",
      text: "Письма и сообщения наружу уходят после подтверждения человека.",
    },
  ],
  text: "Когда вы в форме, вы помните, о чём договорились, отвечаете раньше, чем спросят, и успеваете то, что откладывали. Metobe нужен, чтобы так было всегда — у каждого в команде.",
} as const;

/** What the installer prints on a fresh server (scripts/install.sh, ARCHITECTURE §2.2). */
export const INSTALL_LINES = [
  "docker compose up",
  "миграции применены",
  "сервер отвечает",
] as const;
