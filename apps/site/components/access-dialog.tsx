"use client";

import { buttonVariants } from "@metobe/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@metobe/ui/components/dialog";
import { cn } from "@metobe/ui/lib/utils";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { LeadForm } from "@/components/lead-form";

// The request in a dialog, for the first screens that ask for it with a button. Given an email, it opens on the
// questions about the team; without one, on the email.

export const AccessDialog = ({
  email,
  onOpenChange,
  open,
}: {
  email?: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:max-w-lg sm:p-8">
      <div>
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          Получить доступ
        </DialogTitle>
        <DialogDescription className="mt-2 text-base">
          Пара вопросов о команде — и мы откроем пробный доступ.
        </DialogDescription>
      </div>
      {open && (
        <LeadForm
          heading="h3"
          idPrefix="hero"
          initialEmail={email}
          initialStep={email ? "details" : "email"}
        />
      )}
    </DialogContent>
  </Dialog>
);

/** Two buttons, as on Vercel and magicui: the request, and a way to look first. */
export const HeroButtons = ({
  className,
  secondary,
}: {
  className?: string;
  secondary: { href: string; label: string };
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <button
        className={cn(buttonVariants(), "h-11 px-5 text-[15px]")}
        onClick={() => setOpen(true)}
        type="button"
      >
        Получить доступ
        <ArrowRight data-icon="inline-end" />
      </button>
      <a
        className={cn(
          buttonVariants({ variant: "outline" }),
          "bg-background/60 h-11 px-5 text-[15px] backdrop-blur"
        )}
        href={secondary.href}
      >
        {secondary.label}
      </a>
      <AccessDialog onOpenChange={setOpen} open={open} />
    </div>
  );
};
