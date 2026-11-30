"use client";

import { Badge } from "@metobe/ui/components/reui/badge";
import { IconTile } from "@metobe/ui/components/reui/icon-tile";
import { Input } from "@metobe/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@metobe/ui/components/toggle-group";
import {
  AtSign,
  Bot,
  Building2,
  Calculator,
  Bell,
  BookUser,
  Sun,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  Inbox,
  Check,
  Gauge,
  CircleUserRound,
  ChevronRight,
  Columns3,
  Command,
  ListChecks,
  MessageCircleQuestion,
  MessageSquare,
  PanelsTopLeft,
  Plug,
  Rocket,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  LayoutDashboard,
  LogIn,
  Mail,
  Unplug,
  Paperclip,
  Pencil,
  PencilLine,
  RefreshCw,
  ScrollText,
  Gift,
  KeyRound,
  FoldVertical,
  Sparkles,
  SquareTerminal,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

// Every prototype of the project in one list: what is chosen (and which variant), what is still being chosen, and
// the reference pages. Prototypes are never deleted after the choice — this list is where the choice is written down.
// To add one: an entry below with its area, and — once picked — `chosen` naming the variant.

type Status = "chosen" | "open" | "paused" | "dropped" | "reference";
type Area = "start" | "settings" | "chat" | "tasks" | "memory" | "reference";

interface Entry {
  href: string;
  title: string;
  /** One line: what is being drawn. */
  about: string;
  icon: LucideIcon;
  status: Status;
  area: Area;
  /** The variant that was picked and went into the product. */
  chosen?: string;
}

const AREAS: Record<Area, string> = {
  start: "Вход и первый запуск",
  settings: "Настройки и аккаунт",
  chat: "Чат",
  tasks: "Задачи",
  memory: "Память",
  reference: "Справочно",
};

const ENTRIES: Entry[] = [
  { about: "P40 · лицензия на сервере клиента (D49, ORGS-PLAN §14, ARCH §21): ввод кода (неверный, не оплачено, перенос с предупреждением, перенос ждёт подтверждения); «Лицензия» — состояние, места (куплено, занято, свободно), «оплачено до», «обновления до», последняя связь с Metobe и ссылка «Что сервер отправляет в Metobe», пробная лицензия с жёсткими лимитами и вводом кода обычной лицензии (act=wrong|unpaid|done); выключенный сервер с причиной (не оплачено, перенесён, отозван, пробный период закончился) и вводом лицензии или кода; «Настройки → Обновления» (версия вышла после конца срока: «Продлить обновления»; срок действует: «Обновить») и экран-стоп для образа, поставленного в обход обновлятеля (вернуться на версию или продлить); «Добавить места» одной ценой, доплата в следующий счёт; «Люди» — смена почты человека, «свободных мест нет». Светлая тема, моки. Параметры: scr=code|license|add|people|off|updates|updates-settings, upd=ended|ok, cs=empty|wrong|unpaid|move|wait, st=paid|trial, why=unpaid|moved|revoked|trial, pl=free|full, dlg=email&who=p3; телефон — sz=phone", area: "settings", href: "/dev/prototypes/selfhosted-license?scr=license", icon: KeyRound, status: "open", title: "Лицензия на сервере клиента" },
  { about: "P40 · клиенты self-hosted у суперюзера (D49): список (места, «оплачено до», «обновления до», установка, последняя связь, отметки «молчит больше 3 дней», «часы», «копия», «частые смены людей на местах»), карточка клиента (установки: активна, перенесена, отозвана; выданные пробные лицензии), действия: выдать код, выдать пробную лицензию (дата, места, лимиты), подтвердить перенос; счета self-hosted с отметкой «Оплачен» вручную; в карточке клиента — свёрнутый последний отчёт установки. Параметры: scr=clients|client|bills, c=primer|obrazets|etalon|testov|maket|shablon|osnova|zagotovka, dlg=code|trial|move; телефон — sz=phone", area: "settings", href: "/dev/prototypes/selfhosted-license?scr=clients", icon: Server, status: "open", title: "Клиенты self-hosted у суперюзера" },
  { about: "P35 · лимиты человека (ORGS-PLAN §7.6, D48), без денег: полосы «5 часов» и «неделя» со сбросом, предупреждение над полем ввода с 80 %, при 100 % — карточка, в настоящем выборе модели «×N к лимиту» вместо цен, модели старших тарифов серыми с подписью тарифа или скрыты. «Полоса» — полоса приклеена к полю, при 100 % карточка вместо поля, страница «Лимиты» строками; «Кольцо» — кольцо с процентом у поля всегда, по наведению обе полосы, Alert над полем, страница плитками и столбиками по дням; «Строка» — строка над полем только с 80 %, отправка при 100 % кладёт карточку в ленту, полосы в меню аккаунта. Параметры: scr=chat|page, st=ok|warn5|warnweek|out5|outweek, tier=base|pro|max, up=grey|hide; телефон — sz=phone", area: "settings", href: "/dev/prototypes/seat-limits", icon: Gauge, status: "open", title: "Лимиты человека" },
  { about: "P37 · места у владельца (ORGS-PLAN §6, D48): места по тарифам сейчас и в декабре, занято и свободно, приглашение на место тарифа, повышение тарифа сразу с доплатой (видна до подтверждения), понижение с 1-го, «Свободных мест нет» с «Добавить место и пригласить», «мест меньше, чем занято», использование команды в процентах. «Сводка» — таблица тарифов, счёт за декабрь и люди на одной странице; «Места» — карточка на тариф, место — кружок, свободное — «+»; «Вкладки» — Места / Люди / Использование. Параметры: seats=some|full, dec=ok|short, tab=seats|people|usage; телефон — sz=phone", area: "settings", href: "/dev/prototypes/seats-owner", icon: UserRound, status: "open", title: "Места у владельца" },
  { about: "P36 · организации и люди у суперюзера (D48, ORGS-PLAN §10, О5 и О12): список организаций (статус, владелец, места занято из, к оплате за декабрь с отметкой оплаты, расход на модели и доля выручки, сколько упирались), страница организации (люди с тарифом, процентом недели и расходом; места сейчас и на декабрь с историей; счёт за декабрь по строкам; своя цена, часовой пояс, домены, пробный период), все люди, счета за месяц с «Оплачен», переносом срока и CSV, отключение и включение организации и человека, новая организация со ссылкой-приглашением владельцу. «Таблица» — столбцы, организация с вкладками, новая — окном; «Внимание» — числа сверху, организации по тому, что с ними делать, новая — по шагам; «Список и панель» — список слева, выбранное справа, человек и новая организация в боковой панели. Параметры: scr=orgs|org|people|bills|new, day=25|28|1 (счета выставлены / за 3 дня до срока / 1 декабря, неоплаченные отключены); телефон — sz=phone", area: "settings", href: "/dev/prototypes/platform-orgs", icon: Building2, status: "open", title: "Организации и люди у суперюзера" },
  { about: "P38 · тарифы и прогноз (D48, ORGS-PLAN §5.2, §10, О7 и О13): редактор тарифа — цена, валюта, НДС в цене или сверху, лимиты на неделю и 5 часов (или без окна) с «Неделя в ноль», модели с «×N к лимиту» и ответами в неделю, модель по умолчанию, возможности, архив; прогноз на декабрь — месяц целиком, по тарифам на место, по организациям, «покрутить» (курс, комиссия, НДС, рост нагрузки, недельные лимиты, «все ответы на модели X») без сохранения до «Применить к тарифу». «Страница» — тариф разделами с вкладками, прогноз отчётом и «Покрутить» панелью; «Сравнение» — три тарифа столбцами с правкой в ячейках, ручки прогноза всегда слева; «Карточки» — тариф карточкой с правкой в панели, прогноз по карточкам тарифов. Все числа выдуманы. Параметры: scr=tariff|forecast, t=basic|pro|max; телефон — sz=phone", area: "settings", href: "/dev/prototypes/platform-tariffs", icon: Calculator, status: "open", title: "Тарифы и прогноз" },
  { about: "P35 · раздел администратора «Песочница» (D47): выключатель «Включить песочницу», состояние с «Проверить», пределы правятся здесь (в базе, не в `.env`) с проверкой и подсказкой о памяти сервера, у песочницы «Погасить» с подтверждением, «Интернет из песочницы» (выключен, с предупреждением). «Строки» — список песочниц и правка пределов в строках; «Места» — карточка на каждое место, свободные пунктиром, очередь под ними, как в PlusPortal; «Сводка» — три числа сверху, список под ними, пределы окном (окно отвергнуто: правка в строках). Параметры: svc=ok|runc|down, load=none|some|full; телефон — sz=phone", area: "settings", chosen: "«Сводка» с правкой пределов в строках, как в «Строках»; поля пределов всегда открыты и сохраняются сами (уход фокуса, Enter; Esc — вернуть), без «Изменить»; выключатель — «Включена», как у серверов и прокси", href: "/dev/prototypes/sandbox-admin", icon: SquareTerminal, status: "chosen", title: "Песочница в настройках" },
  { about: "P32–P34 · песочница (D47), раунд 2 (раунд 1 — /sandbox-files/round-1, отвергнут: нужна боковая панель и карточки во всю ширину, как в PlusPortal). Файл — карточкой во всю ширину колонки, картинка — самой картинкой; нажатие — панель справа: шапка в строку, листание файлов ответа ‹ 2/5 ›, «Раскрыть» окном, «Скачать», «Свернуть» в значок у края, «Закрыть», Esc. «Значок · рядом» — значок типа, панель колонкой сужает ленту; «Значок · поверх» — панель поверх ленты с тенью; «Метка · рядом» — метка типа словом вместо значка. На телефоне панель во весь экран", area: "chat", chosen: "«Значок · рядом», без значка «Открыть» — открывает нажатие на карточку; край панели тянется, как у сайдбара", href: "/dev/prototypes/sandbox-files", icon: SquareTerminal, status: "chosen", title: "Код и файлы в ответе" },
  { about: "P31 · защита данных (PII-GUARD-PLAN З5–З7), вторая редакция: вместо одной панели на ответ — свой значок (щит с числом скрытого) у каждого сообщения, шага и у поля ввода; он показывает только свою часть обмена: сообщение — как ушло в модель, шаг — что модель отправила в тул и получила, ответ — как модель его написала. «Лента · на месте» — текст сообщения меняется на версию модели, «Лента · рядом» — версия раскрывается под сообщением; «Ввод · на месте» — скрываемое подчёркнуто точками при вводе, значок меняет текст поля, «Ввод · над текстом» — версия модели внутри поля над текстом; раздел настроек с песочницей. Параметры: scene=thread|composer|settings, var, mark=always, open=1, st=stream, src/model=local, att=yes, svc=down, sc=phone. Выбрано 2026-11-17: лента — «на месте», ввод — «над текстом», настройки как есть", area: "chat", href: "/dev/prototypes/privacy", icon: ShieldCheck, status: "chosen", title: "Защита данных: что получила модель" },
  { about: "P24 · письмо без ответа в «Не упустить» (Г3.1, без модели — по заголовкам и теме, S16) и где включается «Память читает эту почту»: «Строка как все» — строка среди обещаний, переключатель на странице ящика; «Отдельно» — подраздел «Ждут ответа по почте», переключатели в настройках памяти; «Предложение» — пока выключено, предложение включить прямо в «Не упустить». Параметры: экран, почта включена; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-mail-waits", icon: Mail, chosen: "«Предложение»", status: "chosen", title: "Письма без ответа" },
  { about: "P30 · всё, что приходит само, после разделения обещаний и расписаний (D45): «Расписание» — «Напоминания» становятся «Расписанием», напоминания, даты и ритмы одним списком по времени, вид — значком; «Вкладки» — внутри «Напоминания / Даты / Ритмы», ритмы полоской; «По местам» — обещания с колокольчиком в «Календаре», свои напоминания отдельно, даты и ритмы в «Правилах» со строкой «следующий раз». Напоминание об обещании — текстом обещания с меткой «обещание · Ольга Ли». Параметры: расписание есть / пусто; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-schedule", icon: CalendarClock, chosen: "«Расписание»; слова сухие: «Отправлено, не отмечено», «Просрочено», без «придёт само»", status: "chosen", title: "Расписание: напоминания, даты, ритмы" },
  { about: "P29 · все напоминания в одном месте (шаг 6 плана памяти): «Раздел» — пункт в списке «Памяти», группы «пришли, не отмечены / сегодня / завтра / на неделе / позже / повторяются»; «В календаре» — четвёртый вид календаря на 14 дней, повтор развёрнут по дням; «Лента» — один список по времени, пришедшее остаётся на месте. Везде окно «Строки» со строкой «Повторять»; «Готово» у повтора переносит на следующий раз. Параметры: после отправки простое закрывается само / ждёт «Готово», напоминаний нет; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-reminders", icon: Bell, chosen: "«Раздел», после отправки простое закрывается само", status: "chosen", title: "Все напоминания и повтор" },
  { about: "P23 · «Напомнить» в строке «Не упустить» (Г2.4): готовое напоминание второй стороне. «Через чат» — новый чат с просьбой, письмо пишет модель, отправка через «Отправить письмо?»; «На месте» — строка раскрывается в письмо по шаблону, без модели; «Окно» — окно в виде «Строк», письмо пишет модель, «Короче» и «Мягче». Везде видно, где и когда обещано. Параметры: адрес на карточке, почта подключена; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-remind-letter", icon: Mail, chosen: "«Окно»", status: "chosen", title: "Напомнить второй стороне" },
  { about: "P27 · окно «Новое обещание / Напоминание / Обещание» в календаре «Память»: «Строки» — то же модальное окно без подписей, «У места» — карточка на месте клика, «Панель» — панель справа с плашкой в сетке, «Фраза» — одна строка и значки из набранного. Параметры: новое обещание, напоминание, правка; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-promise-dialog", icon: CalendarClock, chosen: "«Строки»", status: "chosen", title: "Окно обещания в календаре" },
  { about: "P20 · «Сверка» давно открытых обещаний (В2.1, Д2): «Списком» — у каждого свои кнопки, «По одному» — одно обещание на экране, четыре действия, клавиши 1–4, «Вернуть последнее», счёт «3 из 11». Параметры: обещаний 11/4; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-reconcile", icon: ListChecks, status: "open", title: "Сверка давно открытых" },
  { about: "P26 · упоминание карточки через @ (Д4): «Одно меню» — серверы и карточки в одном списке под @, «Отдельный знак» — карточки под #. Тёзки различаются подписью (роль, открыто). После выбора имя остаётся в тексте, внизу видно, что уйдёт в ответ", area: "memory", href: "/dev/prototypes/memory-mention", icon: AtSign, status: "open", title: "Карточка через @" },
  { about: "P27 · сроки на странице «Память» (Д6): «Полоса» — колонки на 14 дней, перенос перетаскиванием и «Вернуть», «По дням» — список по дням с меню «Перенести срок» (для телефона). Просрочено и «без срока» — отдельно. Параметры: обещаний 15/5; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-due", icon: CalendarDays, status: "open", title: "Сроки на 14 дней" },
  { about: "P25 · карточка и список открытых обещаний прямо в ответе (Д1): настоящие виджеты чата на подменённых данных — «Выполнено», «Перенести срок», «Удалить» работают на прототипе, память не трогают. «Карточка» (что с человеком), «Список» (что горит), «Список карточки». Параметры: записей много/мало/нет, вид готово/строится; телефон — sz=phone", area: "memory", href: "/dev/prototypes/memory-in-answer", icon: ListChecks, status: "open", title: "Карточка и обещания в ответе" },
  { about: "P22 · карточка человека, раунд 2: три числа «что сейчас» вместо абзаца, обязательства строками с кружком (нажал — закрыл), срок у текста, история с датой в левом поле, тихая строка «Записать…» (клавиша N) — раздел выбирается сам. «Колонкой» или «Баланс» («ждёте» и «обещали» рядом). Раунд 1 — /memory-card/round-1", area: "memory", href: "/dev/prototypes/memory-card", icon: BookUser, chosen: "«Баланс»", status: "chosen", title: "Карточка человека" },
  { about: "P17 · раунд 2: главная остаётся экраном нового чата, в нём — предложения из памяти (кому напомнить, с кем давно не было встречи, свой срок); нажатие кладёт просьбу в поле, в меню «Уже сделано», «Отложить», «Убрать». «Строки», «Карточки» или «Вместо «Начать с»». Раунд 1 (отдельная страница «Сегодня») отвергнут — /today/round-1", area: "memory", href: "/dev/prototypes/today", icon: Sun, chosen: "«Строки», остальной экран — как в приложении", status: "chosen", title: "Предложения на главной" },
  { about: "P18 · вопрос памяти прямо в чате: служебная модель не уверена (какой Андрей, выполнено ли обещание) — вопрос приходит по SSE в открытый чат. Не сообщение ассистента: модель его не видит. Раунд 1 выбрал «Строку» под ответом (/round-1); раунд 2 — как её не упустить: «Акцент», «Плашка», «Плашка и указатель» (кнопка над полем, пока вопрос вне экрана), «Плашка и тост» (sonner, когда вопрос пришёл вне экрана или человек пишет; «Показать» или варианты прямо в тосте)", area: "memory", href: "/dev/prototypes/memory-ask", icon: BookUser, chosen: "«Плашка и тост»: обычный тон, варианты прямо в тосте", status: "chosen", title: "Вопрос памяти в чате" },
  { about: "P16 · страница «Память» (D39): люди, организации, проекты, обязательства, факты с историей, события с двумя датами, правила, «Не записано»; правка и удаление на месте. Ещё пробовали «Ленту» и строку «Запомнено» под ответом в чате (третий вариант)", area: "memory", chosen: "«Карточки»", href: "/dev/prototypes/memory", icon: BookUser, status: "chosen", title: "Память" },
  { about: "Вход по коду и ссылке из письма", area: "start", chosen: "«· срез»", href: "/dev/prototypes/login", icon: LogIn, status: "chosen", title: "Страница входа" },
  { about: "Письмо с кодом и ссылкой (React Email): код крупно, кнопка, записка или запрос в контексте; клиент светлый и тёмный, ru и en, текстовая часть", area: "start", chosen: "«Код»", href: "/dev/prototypes/sign-in-letter", icon: Mail, status: "chosen", title: "Письмо со входом" },
  { about: "Первый вход: подключение источника и модели", area: "start", chosen: "«Шаги», финал «Залп»", href: "/dev/prototypes/onboarding", icon: Rocket, status: "chosen", title: "Онбординг" },
  { about: "Источники, провайдеры и модели: список и деталь", area: "settings", chosen: "«Погружение»", href: "/dev/prototypes/providers", icon: Server, status: "chosen", title: "Источники, провайдеры и модели" },
  { about: "Возможности, цены и сведения о модели", area: "settings", chosen: "Плавающая панель с вкладками", href: "/dev/prototypes/model-editor", icon: SlidersHorizontal, status: "chosen", title: "Редактор модели" },
  { about: "Меню и списки разделов, шапка, телефон", area: "settings", chosen: "«Погружение»", href: "/dev/prototypes/settings-layout", icon: Columns3, status: "chosen", title: "Раскладка настроек" },
  { about: "Личные учётные данные к серверам с инструментами", area: "settings", chosen: "«Погружение · 2»", href: "/dev/prototypes/my-connections", icon: Plug, status: "chosen", title: "Мои подключения" },
  { about: "Профиль, персонализация, сеансы и данные под общей шапкой", area: "settings", chosen: "«Сплошная»", href: "/dev/prototypes/account", icon: UserRound, status: "chosen", title: "Аккаунт" },
  { about: "Что открывается из строки с аватаром внизу боковой панели: тема, язык, переходы, выход", area: "chat", chosen: "«В одну строку»", href: "/dev/prototypes/account-menu", icon: CircleUserRound, status: "chosen", title: "Меню аккаунта" },
  { about: "Чем ограничить высоту ленты шагов: окно, каждый шаг, одна строка или полоса и сцена", area: "chat", chosen: "«Каждый шаг»", href: "/dev/prototypes/activity-height", icon: ListChecks, status: "chosen", title: "Высота ленты" },
  { about: "Файл в композере и в сообщении: полка, колода, лоток, чипы в строке или стопка", area: "chat", chosen: "«Полка»", href: "/dev/prototypes/attachments", icon: Paperclip, status: "chosen", title: "Вложения в чате" },
  { about: "Правка отправленного сообщения вместе с файлами: на месте, в композере, с последствиями или в окне", area: "chat", chosen: "«На месте», «+» открывает выбор файлов сразу", href: "/dev/prototypes/edit-message", icon: Pencil, status: "chosen", title: "Правка сообщения" },
  { about: "Что модель делает, пока отвечает: шаги, подтверждение, итог; лента, строка или панель", area: "chat", chosen: "«Лента», без рамки и «Остановить»", href: "/dev/prototypes/activity", icon: ListChecks, status: "chosen", title: "Активность ответа" },
  { about: "Чат с лёгким боковым меню; настройки отдельным режимом", area: "chat", chosen: "«Режимы»", href: "/dev/prototypes/app-shell", icon: PanelsTopLeft, status: "chosen", title: "Оболочка приложения" },
  { about: "Поле ввода и выбор модели", area: "chat", chosen: "«Избранное + палитра»", href: "/dev/prototypes/composer", icon: MessageSquare, status: "chosen", title: "Поле ввода и выбор модели" },
  { about: "Вход в MCP-сервер своим логином и паролем, токеном или ключом: шапка сервиса, отдельная страница входа или связка Metobe ↔ сервис; ошибки, проверка, телефон", area: "chat", chosen: "«Вход»: под заголовком описание от админа, без причины от модели", href: "/dev/prototypes/mcp-sign-in", icon: LogIn, status: "chosen", title: "Вход в MCP-сервер" },
  { about: "Модель спрашивает то, что знает только пользователь (период, кому писать), по образцу AskUserQuestion из Claude: вопросы на месте поля ввода, чипы вопросов, свой вариант, проверка перед отправкой; раунд 1 (карточка, кнопки) — /ask-user/round-1", area: "chat", chosen: "«Как у Claude», чипы вопросов — степпер ReUI", href: "/dev/prototypes/ask-user", icon: MessageCircleQuestion, status: "chosen", title: "Вопрос от модели" },
  { about: "Просьба подключить сервис прямо в ответе", area: "chat", chosen: "«Плашка»", href: "/dev/prototypes/request-connection", icon: Unplug, status: "chosen", title: "Запрос подключения из чата" },
  { about: "Падающие звёзды по Animata Shooting Stars: звездопад, редкие, окно, к вопросу, отскок от поля ввода. Пасхалка: зажать 1 с на пустом месте — звёзды летят в курсор, заряд (звезда, созвездие, вихрь, сгусток, чёрная дыра), отпустить — фейерверк; чёрная дыра на максимуме 5 с съедает страницу, за горизонтом — экран про отдых. Раунд 3 — /new-chat/round-3", area: "chat", chosen: "«Отскок»; пасхалка — чёрная дыра и экран за горизонтом", href: "/dev/prototypes/new-chat/round-4", icon: Sparkles, status: "chosen", title: "Фон нового чата: звёзды" },
  { about: "Что под экраном нового чата: точечная сетка, которая чувствует курсор; свет в цвете времени суток, стекающий к полю ввода, пока печатаешь; линии от «Начать с» в поле ввода. Параметры: время суток, меньше движения. Ни один не взяли — дальше звёзды, раунд 4", area: "chat", href: "/dev/prototypes/new-chat/round-3", icon: Sparkles, status: "dropped", title: "Фон нового чата" },
  { about: "По ReUI ai-chat-3: приветствие, «Начать с», «Продолжить»; иллюстрация сверху, сбоку, слева от приветствия, без неё или только в первом чате. Первый раунд — /new-chat/round-1", area: "chat", href: "/dev/prototypes/new-chat", icon: Sparkles, chosen: "«Без картинки»; картинка — в первом чате", status: "chosen", title: "Экран нового чата" },
  { about: "Палитра ⌘K: перейти в чат по названию или словам, в раздел настроек, выполнить действие; окно, окно с превью или поиск в боковой панели", area: "chat", href: "/dev/prototypes/command-palette", icon: Command, chosen: "«В сайдбаре»", status: "chosen", title: "Палитра ⌘K" },
  { about: "Статистика в ответе: числа, динамика, прогресс к цели, доли, разброс, рейтинг; плитки, лента или полоса", area: "chat", chosen: "«Полоса»", href: "/dev/prototypes/metrics", icon: Gauge, status: "chosen", title: "Показатели в ответе" },
  { about: "Ещё формы показателей: кто вырос и упал, Парето / ABC, выбросы, воронка, состав (кольцо или полоса) — по два вида каждой", area: "chat", chosen: "«Кто вырос», «Парето», «Выбросы», «Состав»; воронку не взяли", href: "/dev/prototypes/metrics-forms", icon: Gauge, status: "chosen", title: "Показатели: ещё формы" },
  { about: "Графики evilcharts (ECharts) на наших данных и цветах темы: площадь, линия, столбцы, радар, круговая; как их рисует ответ — /evilcharts/in-answer", area: "reference", href: "/dev/prototypes/evilcharts", icon: LayoutDashboard, status: "reference", title: "Графики evilcharts" },
  { about: "D37 · сжать длинный чат итогом служебной модели: как предложить (тихая строка, карточка с цифрами, чип над полем ввода), как идёт сжатие и как итог выглядит в ленте; вернуть как было", area: "chat", chosen: "«Карточка»", href: "/dev/prototypes/compact", icon: FoldVertical, status: "chosen", title: "Сжатие чата" },
  { about: "Что нового после обновления: окно-тур поверх чата, «Больше не показывать»; раунд 2 — вместо скриншотов сам продукт: потрогать, посмотреть, как его нажимает курсор, или рисунок идеи. Раунд 1 со скриншотами (журнал, тур, оглавление) — /whats-new/round-1", area: "chat", chosen: "«Смотреть»", href: "/dev/prototypes/whats-new", icon: Gift, status: "chosen", title: "Что нового" },
  { about: "Обновление Metobe из приложения: что нового, «сейчас» или «ночью», шаги на сервере, откат, история с копиями базы — и что видит человек в чате", area: "settings", chosen: "«Карточка»", href: "/dev/prototypes/updates", icon: RefreshCw, status: "chosen", title: "О системе: обновления" },
  { about: "Расходы по моделям, людям и дням с графиками; две валюты рядом, без суммы: как у Vercel, обзор с плитками, сводка «кто на чём» или отчёт одним столбцом", area: "settings", chosen: "«Обзор», на телефоне — без мини-графиков в плитках и рейтинги вкладками", href: "/dev/prototypes/usage", icon: ChartColumn, status: "chosen", title: "Расходы" },
  { about: "Лицо агента — «Юнит», настольный робот в Hairline: глаза ведут, голова догоняет курсор, моргает, ^ ^ при наведении; цвет агента — свет глаз на тёмном экране, лампа и полоска. Раунд с «Бобом», «Котиком» и «Роботом» отвергнут. Заменён конвейером в /first-agent: это задачи, не агенты (D38)", area: "tasks", href: "/dev/prototypes/agent-face", icon: Bot, status: "dropped", title: "Лицо агента" },
  { about: "P11 · первая задача (не «агент» — только запуски по расписанию, D38), раунд 3 «В чате»: композер подсвечивает части задачи цветом, Hairline-конвейер (шаг ленты — запуск) загорается цветом задачи: лампа и луч сканера, полоска на итогах, недостающее модель спрашивает тут же, в конце — название и свой цвет. Раунды 1–2 — /first-agent/round-1, /first-agent/round-2", area: "tasks", chosen: "Раунд 3 «В чате», фигура — конвейер", href: "/dev/prototypes/first-agent", icon: CalendarClock, status: "chosen", title: "Первая задача" },
  { about: "P12 · итоги задачи в её чате, раунд 2: свежий запуск сверху, история ниже; итог — обычный ответ модели (таблица цен, список писем, сводка продаж с показателями); «Последний итог» с прошлыми под спойлером, «Лента» или «Журнал»", area: "tasks", chosen: "«Последний итог»: прошлые запуски под спойлером", href: "/dev/prototypes/task-results", icon: ScrollText, status: "chosen", title: "Итоги задачи" },
  { about: "P15 · изменение задачи словами (D28): модель предлагает «было → стало», применяет человек; где появляется предложение — над последним итогом, в боковой панели или в карточке задачи; тестовый запуск, «Вернуть как было»", area: "tasks", chosen: "«Карточка задачи»: изменение в её строках; строки «Создана» внизу нет", href: "/dev/prototypes/task-edit", icon: PencilLine, status: "chosen", title: "Изменение задачи" },
  { about: "P14 · письмо от задачи (React Email, @metobe/emails/task-letter): только когда задача ждёт человека — новый итог (таблица, список, ключевые цифры вместо виджета), вопрос, действие после сбоя; «нового нет» не приходит; включается для каждой задачи в её карточке; внизу «Отключить для этой задачи»", area: "tasks", href: "/dev/prototypes/task-letter", icon: Mail, status: "open", title: "Письмо от задачи" },
  { about: "P14 · блоки письма (@metobe/emails/blocks): всё, из чего бывает итог, как это держит почта — markdown, show_table, все формы show_metrics, графики (ряд — столбиками, категории — полосами, круговая — сегментами, радар — таблицей)", area: "tasks", href: "/dev/prototypes/letter-blocks", icon: Mail, status: "open", title: "Блоки письма" },
  { about: "P13 · список задач, страница «Задачи»: имя и расписание, итог последнего запуска, следующий запуск, выключатель; строками, карточками или по вниманию (нужно действие, новые итоги, остальные, выключенные); без задач — «Что поручить?» из P11", area: "tasks", chosen: "«По вниманию · 2»: разбор групп прямо в списке", href: "/dev/prototypes/tasks-list", icon: ListChecks, status: "chosen", title: "Список задач" },
  { about: "P13 · до D38, ещё «агенты» · раунд 3: агенты как чаты, агент держит страницу «что сейчас» или сводка всех итогов; фраза с нажимаемыми кусками, «Ждут вас», уведомление с кнопкой. Раунды 1 и 2 — /agents/round-1, /agents/round-2. Заменён новым «Списком задач» (/tasks-list)", area: "tasks", href: "/dev/prototypes/agents", icon: Bot, status: "dropped", title: "Список задач: раунды 1–3" },
  { about: "P12 · до D38, ещё «агенты» · входящие агентов: сводки, вопросы, сбои и подтверждения в одном списке — лентой, как почта или сначала решения. Отдельных входящих нет: итоги приходят в чат задачи (/task-results)", area: "tasks", href: "/dev/prototypes/inbox", icon: Inbox, status: "dropped", title: "Входящие задач" },
  { about: "Компоненты ReUI и shadcn в теме Metobe", area: "reference", href: "/dev/showcase", icon: LayoutDashboard, status: "reference", title: "Дизайн-система" },
];

const STATUS: Record<Status, { label: string; variant: "success-light" | "warning-light" | "secondary" }> = {
  chosen: { label: "Выбрано", variant: "success-light" },
  open: { label: "Выбираем", variant: "warning-light" },
  paused: { label: "Отложено", variant: "secondary" },
  dropped: { label: "Не взяли", variant: "secondary" },
  reference: { label: "Справочно", variant: "secondary" },
};

type Filter = "all" | Status;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "open", label: "Выбираем" },
  { id: "chosen", label: "Выбрано" },
  { id: "paused", label: "Отложено" },
  { id: "dropped", label: "Не взяли" },
  { id: "reference", label: "Справочно" },
];

const Row = ({ entry }: { entry: Entry }) => {
  const { icon: Icon } = entry;
  return (
    <Link
      className="hover:bg-muted/60 flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors duration-150"
      href={entry.href}
    >
      <IconTile size="sm" variant="frame">
        <Icon />
      </IconTile>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{entry.title}</span>
        <span className="text-muted-foreground truncate text-xs">{entry.about}</span>
      </span>
      {entry.chosen ? (
        <Badge className="max-w-44 shrink-0" size="sm" variant="success-light">
          <Check className="size-3 shrink-0" />
          <span className="truncate">{entry.chosen}</span>
        </Badge>
      ) : (
        <Badge size="sm" variant={STATUS[entry.status].variant}>
          {STATUS[entry.status].label}
        </Badge>
      )}
      <ChevronRight className="text-muted-foreground size-4 shrink-0" />
    </Link>
  );
};

const Group = ({ title, entries }: { title: string; entries: Entry[] }) =>
  entries.length === 0 ? null : (
    <section className="flex flex-col gap-1">
      <h2 className="text-muted-foreground px-2.5 text-[11px] font-medium tracking-wide uppercase">
        {title} <span className="tabular-nums">· {entries.length}</span>
      </h2>
      <div className="flex flex-col">
        {entries.map((e) => (
          <Row entry={e} key={e.href} />
        ))}
      </div>
    </section>
  );

const PrototypesIndex = () => {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = ENTRIES.filter(
    (e) =>
      (filter === "all" || e.status === filter) &&
      (!q || `${e.title} ${e.about} ${e.chosen ?? ""}`.toLowerCase().includes(q))
  );
  const count = (id: Filter) => (id === "all" ? ENTRIES.length : ENTRIES.filter((e) => e.status === id).length);
  // Everything still being chosen stands first, apart from the areas: it is what the next visit is for.
  const open = shown.filter((e) => e.status === "open");
  const rest = shown.filter((e) => e.status !== "open");
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Прототипы Metobe</h1>
        <p className="text-muted-foreground text-sm">
          Что выбрано и вошло в продукт, а что ещё выбираем. Варианты внутри прототипа переключаются пилюлей внизу или клавишами 1–9.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup onValueChange={(v) => v[0] && setFilter(v[0] as Filter)} spacing={0} value={[filter]} variant="outline">
          {FILTERS.map((f) => (
            <ToggleGroupItem key={f.id} value={f.id}>
              {f.label} <span className="text-muted-foreground ml-1 tabular-nums">{count(f.id)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative min-w-40 flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input aria-label="Найти прототип" autoComplete="off" className="pl-8" onChange={(e) => setQuery(e.target.value)} placeholder="Найти прототип" value={query} />
        </div>
      </div>
      <Group entries={open} title="Выбираем сейчас" />
      {(Object.keys(AREAS) as Area[]).map((area) => (
        <Group entries={rest.filter((e) => e.area === area)} key={area} title={AREAS[area]} />
      ))}
      {shown.length === 0 && <p className="text-muted-foreground text-sm">Ничего не нашлось.</p>}
    </main>
  );
};

export default PrototypesIndex;
