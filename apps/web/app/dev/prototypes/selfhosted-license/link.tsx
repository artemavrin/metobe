"use client";

import { Alert, AlertDescription, AlertTitle } from "@metobe/ui/components/reui/alert";
import { Button } from "@metobe/ui/components/button";
import { CircleAlert, Info, RefreshCw, TriangleAlert } from "lucide-react";

import { useProto } from "../memory/frame";
import { LINK_CAUSES, LINK_LAST_OK, LINK_LEFT } from "./data";
import { useP40State } from "./state";

// Полоса «Нет связи с Metobe» (ORGS-PLAN §14.6, ARCH §21.4): владельцу и админам организации, не обычным людям.
// Причина, что открыть, до какой даты действует лицензия. Уровень растёт к сроку: больше 7 суток — информация,
// меньше 7 — предупреждение, меньше суток — ошибка. Исчезает после первой успешной связи.

export const LinkBanner = ({ code }: { code?: boolean }) => {
  const s = useP40State();
  const { say } = useProto();
  if (!s.link) return null;
  const cause = LINK_CAUSES[s.linkKind];
  const left = LINK_LEFT[s.linkLeft];
  const variant = left.level === "error" ? "destructive" : left.level === "warning" ? "warning" : "info";
  const Icon = left.level === "error" ? CircleAlert : left.level === "warning" ? TriangleAlert : Info;
  return (
    <Alert variant={variant}>
      <Icon />
      <AlertTitle>{code ? "Нет связи с Metobe: активация невозможна" : `Нет связи с Metobe с ${LINK_LAST_OK.replace(" в ", ", ")}`}</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span>{cause.cause}</span>
        <span>
          {cause.fix
            ? `${cause.fix} Входящих соединений не нужно. Прокси можно указать в «Платформа → Прокси».`
            : "Открывать ничего не нужно: повтор — через 15 минут."}
        </span>
        {!code && (
          <span>
            Лицензия действует до {left.date}
            {left.level === "info" ? "" : ` (осталось: ${left.left})`}. Без связи она не продлится после оплаты, нельзя докупить места и увидеть цену.
          </span>
        )}
        <span className="flex flex-wrap items-center gap-3 pt-1">
          {s.scr !== "license" && (
            <Button onClick={() => say(`Связи по-прежнему нет: ${cause.cause}`)} size="sm" variant="outline">
              <RefreshCw />
              Проверить сейчас
            </Button>
          )}
          <a className="text-xs underline underline-offset-2" href="#">
            Что открыть в сети
          </a>
        </span>
      </AlertDescription>
    </Alert>
  );
};

/** Новая цена места: сервер получает её от узла вместе с датой начала; своих цен в прототипе нет. */
export const PriceNotice = () => {
  const s = useP40State();
  if (!s.priceNext) return null;
  return (
    <Alert variant="info">
      <Info />
      <AlertTitle>С 1 февраля 2027 цена места изменится</AlertTitle>
      <AlertDescription>Новая цена — в письме владельцу и в счёте за февраль. Выставленные счета не меняются.</AlertDescription>
    </Alert>
  );
};
