"use client";

import { Button } from "@metobe/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@metobe/ui/components/dialog";
import { cn } from "@metobe/ui/lib/utils";
import { ChevronLeft, Menu } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { usePhone } from "../privacy/frame";
import { LinkBanner, PriceNotice } from "./link";
import { useP40State } from "./state";
import type { Scr } from "./state";

// Рамки P40. «Сервер»: настройки админа клиента с боковым меню либо голая страница без меню — когда сервер не
// активирован, выключен или обновления закончились и ничего, кроме одного экрана, нет. «Облако»: раздел «Платформа»
// суперюзера с новым пунктом «Self-hosted». Телефон — узкое окно или `sz=phone`: кадр 390 px.

interface NavItem {
  label: string;
  scr?: Scr;
  /** Ссылка на другой прототип. */
  href?: string;
}

const SERVER_NAV: NavItem[] = [
  { label: "Люди", scr: "people" },
  { label: "Лимиты" },
  { label: "Модели" },
  { label: "Источники" },
  { label: "Лицензия", scr: "license" },
  { label: "Обновления", scr: "updates-settings" },
  { label: "О системе" },
];

const CLOUD_NAV: { title: string; items: (NavItem & { id: string })[] }[] = [
  {
    items: [
      { href: "/dev/prototypes/platform-orgs?scr=orgs", id: "orgs", label: "Организации" },
      { href: "/dev/prototypes/platform-orgs?scr=people", id: "people", label: "Люди" },
      { href: "/dev/prototypes/platform-orgs?scr=bills", id: "bills-cloud", label: "Счета" },
      { href: "/dev/prototypes/platform-tariffs?scr=tariff", id: "tariffs", label: "Тарифы" },
    ],
    title: "Платформа",
  },
  {
    items: [
      { id: "clients", label: "Клиенты", scr: "clients" },
      { id: "bills", label: "Счета self-hosted", scr: "bills" },
    ],
    title: "Self-hosted",
  },
];

const navClass = (active: boolean, dead?: boolean) =>
  cn("rounded-md px-2 py-1.5 text-left", active ? "bg-sidebar-accent font-medium" : "text-muted-foreground", !dead && !active && "hover:text-foreground", dead && "pointer-events-none");

const PhoneFrame = ({ title, back, menu, children }: { title: string; back?: () => void; menu?: ReactNode; children: ReactNode }) => (
  <div className="bg-muted/40 flex min-h-dvh justify-center py-8 max-sm:py-0">
    <div className="bg-background text-foreground relative flex h-[812px] w-[390px] flex-col overflow-hidden rounded-[2.5rem] border pt-6 shadow-xl max-sm:h-dvh max-sm:w-full max-sm:rounded-none max-sm:border-0 max-sm:pt-0">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b px-2 text-sm font-medium">
        {back ? (
          <Button aria-label="Назад" onClick={back} size="icon-sm" variant="ghost">
            <ChevronLeft />
          </Button>
        ) : (
          menu ?? <span className="w-2" />
        )}
        <span className="truncate">{title}</span>
      </div>
      <div className="@container min-h-0 flex-1 overflow-y-auto text-sm">{children}</div>
    </div>
  </div>
);

const MenuDialog = ({ title, children }: { title: string; children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button aria-label="Разделы" onClick={() => setOpen(true)} size="icon-sm" variant="ghost">
        <Menu />
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <nav className="flex flex-col gap-1 text-sm" onClick={() => setOpen(false)}>
            {children}
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
};

/** Сервер клиента. `bare` — ни меню, ни настроек: только этот экран. */
export const ServerWindow = ({ title, active, bare, back, children }: { title: string; active?: Scr; bare?: boolean; back?: () => void; children: ReactNode }) => {
  const s = useP40State();
  const phone = usePhone();
  const items = SERVER_NAV.map((n) =>
    n.scr ? (
      <button className={navClass(active === n.scr || (n.scr === "license" && active === "add"))} key={n.label} onClick={() => s.go(n.scr as Scr)} type="button">
        {n.label}
        {n.scr === "license" && s.link && <span aria-label="Нет связи с Metobe" className="ml-2 inline-block size-1.5 rounded-full bg-amber-500 align-middle" />}
      </button>
    ) : (
      <span className={navClass(false, true)} key={n.label}>
        {n.label}
      </span>
    )
  );
  if (phone) {
    return (
      <PhoneFrame
        back={back}
        menu={bare ? undefined : <MenuDialog title="Администрирование">{items}</MenuDialog>}
        title={title}
      >
        {children}
      </PhoneFrame>
    );
  }
  if (bare) {
    return (
      <div className="bg-background text-foreground flex h-dvh flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 text-sm font-medium">
          <span className="bg-foreground text-background grid size-5 place-items-center rounded text-[11px] font-semibold">M</span>
          Metobe
        </header>
        <main className="@container min-h-0 flex-1 overflow-y-auto text-sm">{children}</main>
      </div>
    );
  }
  return (
    <div className="bg-background text-foreground flex h-dvh overflow-hidden">
      <aside className="bg-sidebar text-sidebar-foreground flex w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r p-2 text-sm">
        <span className="text-muted-foreground px-2 pt-2 pb-1 text-[11px] font-medium tracking-wide uppercase">Администрирование</span>
        {items}
      </aside>
      <main className="@container min-w-0 flex-1 overflow-y-auto text-sm">{children}</main>
    </div>
  );
};

/** Раздел суперюзера облака. */
export const CloudWindow = ({ title, active, back, children }: { title: string; active: "clients" | "bills"; back?: () => void; children: ReactNode }) => {
  const s = useP40State();
  const phone = usePhone();
  const phoneSuffix = phone ? "&sz=phone" : "";
  const nav = CLOUD_NAV.map((g) => (
    <div className="flex flex-col gap-1" key={g.title}>
      <span className="text-muted-foreground px-2 pt-3 pb-1 text-[11px] font-medium tracking-wide uppercase">{g.title}</span>
      {g.items.map((n) =>
        n.scr ? (
          <button className={navClass(active === n.id)} key={n.id} onClick={() => s.go(n.scr as Scr)} type="button">
            {n.label}
          </button>
        ) : (
          <a className={navClass(false)} href={`${n.href}${phoneSuffix}`} key={n.id}>
            {n.label}
          </a>
        )
      )}
    </div>
  ));
  if (phone) {
    return (
      <PhoneFrame back={back} menu={<MenuDialog title="Платформа">{nav}</MenuDialog>} title={title}>
        {children}
      </PhoneFrame>
    );
  }
  return (
    <div className="bg-background text-foreground flex h-dvh overflow-hidden">
      <aside className="bg-sidebar text-sidebar-foreground flex w-60 shrink-0 flex-col overflow-y-auto border-r p-2 pt-0 text-sm">{nav}</aside>
      <main className="@container min-w-0 flex-1 overflow-y-auto text-sm">{children}</main>
    </div>
  );
};

/** Страница по центру голого экрана: заголовок, текст, содержимое. */
export const Center = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <div className="animate-in fade-in slide-in-from-bottom-1.5 fill-mode-both motion-reduce:slide-in-from-bottom-0 mx-auto flex min-h-full w-full flex-col justify-center gap-6 px-4 py-10 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ maxWidth: wide ? 640 : 480 }}>
    {children}
  </div>
);

/** Ширина страницы настроек и раздела суперюзера. */
export const Page = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <div
    className={cn(
      "animate-in fade-in slide-in-from-bottom-1.5 fill-mode-both motion-reduce:slide-in-from-bottom-0 mx-auto flex w-full flex-col gap-6 px-4 pt-4 pb-24 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] md:gap-8 md:px-10 md:pt-8",
      wide ? "max-w-6xl" : "max-w-4xl"
    )}
  >
    <LinkBanner />
    <PriceNotice />
    {children}
  </div>
);
