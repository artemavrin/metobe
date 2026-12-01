"use client";

import { Button } from "@metobe/ui/components/button";
import { Checkbox } from "@metobe/ui/components/checkbox";
import { Field, FieldError, FieldLabel } from "@metobe/ui/components/field";
import { Input } from "@metobe/ui/components/input";
import { Spinner } from "@metobe/ui/components/spinner";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@metobe/ui/components/toggle-group";
import { cn } from "@metobe/ui/lib/utils";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { submitLead } from "@/app/actions";
import {
  HOSTING_IDS,
  looksLikeEmail,
  HOSTING_LABELS,
  TEAM_SIZE_IDS,
  TEAM_SIZE_LABELS,
} from "@/lib/lead";
import type { HostingId, LeadField, LeadState, TeamSizeId } from "@/lib/lead";
import { rise, stepEnter } from "@/lib/motion";

// The request for trial access, in two steps like the sign-in: the email first (nothing leaves the page yet), then
// what we need to answer. As in the sign-in, every step brings its own heading and the step before it goes — so the
// block never holds two texts at once and its top edge never moves. The next step slides in from the right, going
// back slides from the left.

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
];
const UTM_STORE = "site-utm";

// A chosen chip says so with the brand colour; the theme's grey alone is too quiet next to the unchosen ones.
const CHIP =
  "h-10 px-3.5 sm:h-9 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-foreground dark:aria-pressed:bg-primary/25";

const SIZES = TEAM_SIZE_IDS.map((id) => ({ id, label: TEAM_SIZE_LABELS[id] }));
const HOSTINGS = HOSTING_IDS.map((id) => ({ id, label: HOSTING_LABELS[id] }));

/** Keeps the marks of the visit (utm_*) for the session: the person may read the page for a while before asking. */
const rememberVisit = () => {
  try {
    const found: Record<string, string> = {};
    const query = new URLSearchParams(window.location.search);
    for (const key of UTM_KEYS) {
      const value = query.get(key);
      if (value) {
        found[key] = value;
      }
    }
    if (Object.keys(found).length > 0) {
      sessionStorage.setItem(UTM_STORE, JSON.stringify(found));
    }
  } catch {
    // Storage blocked: the request goes without marks.
  }
};

const recallVisit = () => {
  try {
    return sessionStorage.getItem(UTM_STORE) ?? "";
  } catch {
    return "";
  }
};

type HeadingLevel = "h1" | "h2" | "h3";

/** The title of a step and the line under it. */
const StepHead = ({
  title,
  level: Heading = "h1",
  children,
}: {
  title: string;
  level?: HeadingLevel;
  children?: ReactNode;
}) => (
  <div className="mb-8">
    <Heading
      className={cn(
        Heading === "h3" ? "text-xl" : "text-3xl",
        "leading-tight font-semibold tracking-[-0.025em] text-balance"
      )}
    >
      {title}
    </Heading>
    {children && (
      <div className="text-muted-foreground mt-3 leading-relaxed">
        {children}
      </div>
    )}
  </div>
);

const TextField = ({
  id,
  label,
  hint,
  error,
  ...input
}: Omit<ComponentProps<typeof Input>, "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}) => (
  <Field data-invalid={Boolean(error)}>
    <FieldLabel htmlFor={id}>
      {label}
      {hint && (
        <span className="text-muted-foreground font-normal"> · {hint}</span>
      )}
    </FieldLabel>
    <Input
      aria-invalid={Boolean(error)}
      className="h-11 sm:h-10"
      id={id}
      {...input}
    />
    {error && <FieldError>{error}</FieldError>}
  </Field>
);

/** One choice out of a few, as chips; the group is named by its label for readers. */
const ChoiceField = <T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  options: readonly { id: T; label: string }[];
  value: T | "";
  onChange: (next: T | undefined) => void;
  error?: string;
}) => (
  <Field data-invalid={Boolean(error)}>
    <FieldLabel id={`${id}-label`}>{label}</FieldLabel>
    <ToggleGroup
      aria-labelledby={`${id}-label`}
      className="flex-wrap"
      onValueChange={(next) => onChange(next[0] as T | undefined)}
      spacing={2}
      value={value ? [value] : []}
      variant="outline"
    >
      {options.map((option) => (
        <ToggleGroupItem className={CHIP} key={option.id} value={option.id}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
    {error && <FieldError>{error}</FieldError>}
  </Field>
);

const Consent = ({
  id,
  checked,
  onChange,
  error,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  error?: string;
}) => (
  <Field data-invalid={Boolean(error)}>
    <label
      className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed"
      htmlFor={id}
    >
      <Checkbox
        aria-invalid={Boolean(error)}
        checked={checked}
        className="mt-0.5"
        id={id}
        name="consent"
        onCheckedChange={onChange}
      />
      <span>
        Даю согласие на обработку персональных данных на условиях{" "}
        <a
          className="underline underline-offset-4"
          href="/consent"
          rel="noopener"
          target="_blank"
        >
          согласия
        </a>{" "}
        и{" "}
        <a
          className="underline underline-offset-4"
          href="/policy"
          rel="noopener"
          target="_blank"
        >
          политики
        </a>
      </span>
    </label>
    {error && <FieldError>{error}</FieldError>}
  </Field>
);

interface Details {
  company: string;
  consent: boolean;
  hosting: HostingId;
  size: TeamSizeId | "";
  telegram: string;
}

const EMPTY: Details = {
  company: "",
  consent: false,
  hosting: "unknown",
  size: "",
  telegram: "",
};

const EmailStep = ({
  idPrefix,
  intro,
  note,
  rising,
  slide,
  email,
  onEmail,
  onNext,
}: {
  idPrefix: string;
  intro?: ReactNode;
  note?: string;
  /** The form rises into place on load (the first screen); further down it just appears. */
  rising: boolean;
  /** How the step comes in after another one was left; nothing on the first showing. */
  slide?: string;
  email: string;
  onEmail: (next: string) => void;
  onNext: () => void;
}) => {
  const [error, setError] = useState<string>();
  const [misses, setMisses] = useState(0);
  const motion = rising ? rise(120) : undefined;
  const id = `${idPrefix}-email`;

  return (
    <div className={slide}>
      {intro}
      <div
        className={cn("max-w-lg", intro && "mt-10", motion?.className)}
        style={motion?.style}
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (looksLikeEmail(email)) {
              setError(undefined);
              onNext();
              return;
            }
            setError("Введите корректный рабочий email");
            setMisses((m) => m + 1);
          }}
        >
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor={id}>Рабочая почта</FieldLabel>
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
                  aria-describedby={error ? `${id}-error` : undefined}
                  aria-invalid={Boolean(error)}
                  autoComplete="email"
                  className="h-11 sm:h-10"
                  id={id}
                  inputMode="email"
                  name="email"
                  onChange={(event) => onEmail(event.target.value)}
                  placeholder="name@company.ru"
                  type="email"
                  value={email}
                />
              </div>
              <Button className="h-11 shrink-0 px-5 sm:h-10" type="submit">
                Получить доступ
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
          </Field>
        </form>
        {note && <p className="text-muted-foreground mt-3 text-sm">{note}</p>}
      </div>
    </div>
  );
};

const DetailsStep = ({
  idPrefix,
  heading,
  slide,
  email,
  utm,
  details,
  onDetails,
  onBack,
  onDone,
}: {
  idPrefix: string;
  heading: HeadingLevel;
  slide: string;
  email: string;
  utm: string;
  details: Details;
  onDetails: (patch: Partial<Details>) => void;
  onBack: () => void;
  onDone: () => void;
}) => {
  const [state, action, pending] = useActionState<LeadState, FormData>(
    submitLead,
    { status: "idle" }
  );
  const accepted = state.status === "ok";
  useEffect(() => {
    if (accepted) {
      onDone();
    }
  }, [accepted, onDone]);

  const errors: Partial<Record<LeadField, string>> =
    (state.status === "error" && state.fieldErrors) || {};
  const failure = state.status === "error" ? state : undefined;

  return (
    <form action={action} className={cn(slide, "max-w-lg")} noValidate>
      <StepHead level={heading} title="Расскажите о команде">
        <p className="break-words">Заявка для {email}</p>
        <Button
          className="text-muted-foreground mt-1 -ml-2 h-7 gap-1.5 px-2 font-normal"
          onClick={onBack}
          size="sm"
          type="button"
          variant="ghost"
        >
          <ArrowLeft />
          Другая почта
        </Button>
      </StepHead>

      <input name="email" type="hidden" value={email} />
      <input name="size" type="hidden" value={details.size} />
      <input name="hosting" type="hidden" value={details.hosting} />
      <input name="utm" type="hidden" value={utm} />
      {/* A field no person sees: a bot fills it, and the request is quietly dropped */}
      <input
        aria-hidden
        autoComplete="off"
        className="sr-only"
        name="website"
        tabIndex={-1}
        type="text"
      />

      <div className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            autoComplete="organization"
            autoFocus
            error={errors.company}
            id={`${idPrefix}-company`}
            label="Компания"
            name="company"
            onChange={(event) => onDetails({ company: event.target.value })}
            value={details.company}
          />
          <TextField
            autoCapitalize="none"
            error={errors.telegram}
            hint="по желанию"
            id={`${idPrefix}-telegram`}
            label="Telegram"
            name="telegram"
            onChange={(event) => onDetails({ telegram: event.target.value })}
            placeholder="@имя"
            value={details.telegram}
          />
        </div>
        <ChoiceField
          error={errors.size}
          id={`${idPrefix}-size`}
          label="Размер команды"
          onChange={(size) => onDetails({ size: size ?? "" })}
          options={SIZES}
          value={details.size}
        />
        <ChoiceField
          id={`${idPrefix}-hosting`}
          label="Как удобнее"
          onChange={(hosting) =>
            onDetails({ hosting: hosting ?? details.hosting })
          }
          options={HOSTINGS}
          value={details.hosting}
        />
        <Consent
          checked={details.consent}
          error={errors.consent}
          id={`${idPrefix}-consent`}
          onChange={(consent) => onDetails({ consent })}
        />
        <div>
          <Button
            className="relative h-11 w-full sm:h-10"
            disabled={pending}
            type="submit"
          >
            <span className={cn(pending && "opacity-0")}>Отправить заявку</span>
            {pending && <Spinner className="absolute" />}
          </Button>
          {failure?.message && (
            <p className="text-destructive mt-3 text-sm" role="alert">
              {failure.message}
              {failure.contact && (
                <>
                  {" "}
                  Напишите нам:{" "}
                  <a
                    className="underline underline-offset-4"
                    href={`mailto:${failure.contact}`}
                  >
                    {failure.contact}
                  </a>
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </form>
  );
};

const DoneStep = ({
  email,
  heading,
}: {
  email: string;
  heading: HeadingLevel;
}) => (
  <output className={cn("block", stepEnter())}>
    <span className="bg-primary/10 text-sidebar-primary mb-6 inline-flex size-10 items-center justify-center rounded-xl">
      <Check className="size-5" />
    </span>
    <StepHead level={heading} title="Заявка у нас">
      Ответим на{" "}
      <span className="text-foreground font-medium break-words">{email}</span> в
      течение рабочего дня и откроем пробный доступ.
    </StepHead>
  </output>
);

type Step = "email" | "details" | "done";

export const LeadForm = ({
  idPrefix = "lead",
  intro,
  note,
  entrance = false,
  heading = "h1",
  defaultHosting,
  initialEmail = "",
  initialStep = "email",
}: {
  idPrefix?: string;
  /** What stands above the email on the first step: the page's own heading and line. */
  intro?: ReactNode;
  /** A line under the email field on the first step. */
  note?: string;
  /** The first step rises into place on load (the first screen); a form further down just appears. */
  entrance?: boolean;
  /** The level of the step headings: h1 on the first screen, lower inside a section or a dialog. */
  heading?: HeadingLevel;
  /** The hosting chosen in advance, when the form opens from a plan's card. */
  defaultHosting?: HostingId;
  /** The email already typed elsewhere, when the form opens on its second step. */
  initialEmail?: string;
  initialStep?: Step;
}) => {
  const [step, setStep] = useState<Step>(initialStep);
  const [back, setBack] = useState(false);
  // Whether a step has been left yet: the first showing of the first step has no slide of its own.
  const [moved, setMoved] = useState(false);
  const [email, setEmail] = useState(initialEmail);
  const [utm, setUtm] = useState("");
  const [details, setDetails] = useState<Details>({
    ...EMPTY,
    hosting: defaultHosting ?? EMPTY.hosting,
  });

  useEffect(rememberVisit, []);

  const go = (next: Step, backwards: boolean) => {
    setBack(backwards);
    setMoved(true);
    setStep(next);
  };

  if (step === "done") {
    return <DoneStep email={email} heading={heading} />;
  }
  if (step === "details") {
    return (
      <DetailsStep
        details={details}
        email={email}
        heading={heading}
        idPrefix={idPrefix}
        onBack={() => go("email", true)}
        onDetails={(patch) => setDetails((d) => ({ ...d, ...patch }))}
        onDone={() => go("done", false)}
        slide={stepEnter(back)}
        utm={utm}
      />
    );
  }
  return (
    <EmailStep
      email={email}
      idPrefix={idPrefix}
      intro={intro}
      note={note}
      onEmail={setEmail}
      onNext={() => {
        setUtm(recallVisit());
        go("details", false);
      }}
      rising={entrance && !moved}
      slide={moved ? stepEnter(back) : undefined}
    />
  );
};
