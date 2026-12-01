// Every word of the page that is not in a component. One file, so the words can move to next-intl as they are.

export const NAV = [
  { href: "#product", label: "Как это работает" },
  { href: "#models", label: "Модели" },
] as const;

/** The same lines as the sign-in panel (authBrand.taglines in packages/i18n): the site and the product speak alike. */
export const TAGLINES = [
  {
    text: "Черновики, разбор материалов, поиск и проверка — Metobe берёт рутину на себя, а вы занимаетесь главным.",
    title: "Меньше рутины, больше результата",
  },
  {
    text: "Разобраться, написать, проверить, решить — помощник рядом в любой задаче.",
    title: "Каждый день — чуть сильнее",
  },
  {
    text: "Думайте вслух, спрашивайте, пробуйте — Metobe помогает довести мысль до результата.",
    title: "Второй мозг для вашей работы",
  },
  {
    text: "Ответы, идеи и черновики за минуты — и остаётся время на то, что можете сделать только вы.",
    title: "Успевайте больше за тот же день",
  },
  {
    text: "У каждого в команде — сильный помощник, и вся команда движется быстрее.",
    title: "Команда в лучшей форме",
  },
] as const;

export const HERO = {
  note: "Покажем Metobe на ваших задачах и откроем пробный доступ",
  text: "Сильные модели в одном окне — с памятью о ваших делах, задачами по расписанию и инструментами компании.",
  title: "ИИ-рабочее место для всей команды",
} as const;

export const MODELS_LABEL = "Работает с моделями, которые выберете вы";

export const PRODUCT = {
  note: "Данные в примерах выдуманные.",
  text: "Четыре обычных момента рабочего дня.",
  title: "Посмотрите, как это выглядит в работе",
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
