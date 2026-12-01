import { cn } from "@metobe/ui/lib/utils";
import { ArrowUp, Brain, ListTodo, SquarePen } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { Scene } from "@/components/scenes";
import { SCENES } from "@/content/site";
import type { SceneId } from "@/content/site";

// The product's window, drawn from the same tokens as the product: a sidebar with the chats, the chat, the composer.
// Not a screenshot — it follows the theme, stays sharp at any size and plays the scene put in it.

export const AppWindow = ({ scene }: { scene: SceneId }) => {
  const current = SCENES.find((s) => s.id === scene) ?? SCENES[0];
  return (
    <div className="bg-background overflow-hidden rounded-2xl border shadow-[0_24px_60px_-24px_rgb(0_0_0/0.25),0_2px_6px_-2px_rgb(0_0_0/0.08)] dark:shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)]">
      <div className="grid h-[34rem] md:grid-cols-[13.5rem_1fr]">
        <aside
          aria-hidden
          className="bg-sidebar text-sidebar-foreground hidden flex-col gap-0.5 border-r p-3 text-sm md:flex"
        >
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <BrandMark className="size-6 rounded-md text-[10px]" />
            <span className="font-semibold tracking-tight">Metobe</span>
            <SquarePen className="text-muted-foreground ml-auto size-4" />
          </div>
          <p className="text-muted-foreground px-2 pt-3 pb-1 text-xs">
            Сегодня
          </p>
          {SCENES.map((s) => (
            <div
              className={cn(
                "truncate rounded-lg px-2 py-1.5 transition-colors duration-200",
                s.id === scene
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground/70"
              )}
              key={s.id}
            >
              {s.chat}
            </div>
          ))}
          <div className="mt-auto space-y-0.5 pt-3">
            <div className="text-sidebar-foreground/70 flex items-center gap-2 rounded-lg px-2 py-1.5">
              <ListTodo className="size-4" />
              Задачи
            </div>
            <div className="text-sidebar-foreground/70 flex items-center gap-2 rounded-lg px-2 py-1.5">
              <Brain className="size-4" />
              Память
            </div>
            <div className="mt-1.5 flex items-center gap-2.5 border-t px-2 pt-3">
              <span className="bg-muted text-muted-foreground inline-flex size-6 items-center justify-center rounded-full text-[10px] font-medium">
                АК
              </span>
              <span className="truncate text-[13px]">Анна Ковалёва</span>
            </div>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex h-12 shrink-0 items-center border-b px-4">
            <p className="truncate text-sm font-medium">{current.chat}</p>
          </div>
          {/* A new key per scene replays the scene from its first line */}
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 py-5 sm:px-6">
            <Scene id={scene} key={scene} />
          </div>
          <div
            aria-hidden
            className="bg-background m-3 flex shrink-0 items-center gap-3 rounded-2xl border py-2 pr-2 pl-4 shadow-[0_1px_2px_-1px_rgb(0_0_0/0.08)]"
          >
            <span className="text-muted-foreground flex-1 text-sm">
              Спросите что угодно
            </span>
            <span className="bg-primary text-primary-foreground inline-flex size-8 items-center justify-center rounded-full">
              <ArrowUp className="size-4" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
