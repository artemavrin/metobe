"use client";

import { Button } from "@metobe/ui/components/button";
import { Field, FieldError, FieldLabel } from "@metobe/ui/components/field";
import { Input } from "@metobe/ui/components/input";
import { cn } from "@metobe/ui/lib/utils";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { AccessDialog } from "@/components/access-dialog";
import { looksLikeEmail } from "@/lib/lead";

// The request starts on the first screen with the email alone; the questions about the team open in a dialog, so the
// first screen never changes height under the person's eyes. Nothing leaves the page until the dialog is sent.

export const HeroLead = ({
  note,
  className,
}: {
  note: string;
  className?: string;
}) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [misses, setMisses] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <div className={className}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!looksLikeEmail(email)) {
            setError("Введите корректный рабочий email");
            setMisses((m) => m + 1);
            return;
          }
          setError(undefined);
          setOpen(true);
        }}
      >
        <Field data-invalid={Boolean(error)}>
          <FieldLabel className="sr-only" htmlFor="hero-email">
            Рабочая почта
          </FieldLabel>
          <div className="flex flex-col gap-3 sm:flex-row">
            {/* The key replays the shake on every miss */}
            <div
              className={cn(
                "flex-1",
                misses > 0 && "animate-shake motion-reduce:animate-none"
              )}
              key={misses}
            >
              <Input
                aria-describedby={error ? "hero-email-error" : undefined}
                aria-invalid={Boolean(error)}
                autoComplete="email"
                className="bg-background h-11"
                id="hero-email"
                inputMode="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Рабочая почта"
                type="email"
                value={email}
              />
            </div>
            <Button className="h-11 shrink-0 px-5" type="submit">
              Получить доступ
              <ArrowRight data-icon="inline-end" />
            </Button>
          </div>
          {error && <FieldError id="hero-email-error">{error}</FieldError>}
        </Field>
      </form>
      <p className="text-muted-foreground mt-3 text-sm">{note}</p>

      <AccessDialog email={email.trim()} onOpenChange={setOpen} open={open} />
    </div>
  );
};
