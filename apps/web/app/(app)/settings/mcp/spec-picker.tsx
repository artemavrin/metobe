"use client";

import type { ApiSpecError, ApiSpecSummary } from "@metobe/contracts/api-specs";
import { Button } from "@metobe/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@metobe/ui/components/field";
import { Input } from "@metobe/ui/components/input";
import { Spinner } from "@metobe/ui/components/spinner";
import { FileUp, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { loadSpec } from "./actions";
import type { SpecResult } from "./actions";

// An API's OpenAPI description, by link or as a file (ARCH §17.8): taken on the server — the same content is one
// record — and summed up here: its title, how many operations, what was left out.

export interface LoadedSpec {
  spec: ApiSpecSummary;
  specUrl: string | null;
}

/** A file goes through a route: a description may be past a server action's body limit. */
const uploadSpec = async (file: File): Promise<SpecResult> => {
  const form = new FormData();
  form.set("file", file);
  try {
    const response = await fetch("/api/catalog/specs", {
      body: form,
      method: "POST",
    });
    return (await response.json()) as SpecResult;
  } catch {
    return { error: "fetch", ok: false };
  }
};

/** A link and «load», or a file: what the description is comes back to `onLoaded`. */
export const SpecPicker = ({
  autoFocus,
  initialUrl = "",
  onLoaded,
}: {
  autoFocus?: boolean;
  initialUrl?: string;
  onLoaded: (loaded: LoadedSpec) => void;
}) => {
  const t = useTranslations("connections");
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<ApiSpecError | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const take = (load: () => Promise<SpecResult>) =>
    start(async () => {
      setError(null);
      const result = await load();
      if (result.ok) {
        onLoaded({ spec: result.spec, specUrl: result.specUrl });
      } else {
        setError(result.error);
      }
    });
  return (
    <Field data-invalid={error !== null}>
      <FieldLabel htmlFor="api-spec-url">{t("new.api.spec")}</FieldLabel>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          aria-invalid={error !== null}
          autoComplete="off"
          autoFocus={autoFocus}
          className="font-mono"
          data-1p-ignore
          data-lpignore="true"
          id="api-spec-url"
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (url.trim() && !pending) {
                take(() => loadSpec(url));
              }
            }
          }}
          placeholder="https://example.com/openapi.json"
          readOnly={pending}
          spellCheck={false}
          value={url}
        />
        <div className="flex gap-2">
          <Button
            disabled={!url.trim() || pending}
            onClick={() => take(() => loadSpec(url))}
            type="button"
            variant="outline"
          >
            {pending && <Spinner />}
            {t("new.api.load")}
          </Button>
          <Button
            disabled={pending}
            onClick={() => fileInput.current?.click()}
            type="button"
            variant="outline"
          >
            <FileUp />
            {t("new.api.file")}
          </Button>
        </div>
        <input
          accept=".json,.yaml,.yml,application/json,application/yaml,text/yaml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              take(() => uploadSpec(file));
            }
          }}
          ref={fileInput}
          tabIndex={-1}
          type="file"
        />
      </div>
      {error ? (
        <FieldError>{t(`specErrors.${error}`)}</FieldError>
      ) : (
        <FieldDescription>{t("new.api.specHint")}</FieldDescription>
      )}
    </Field>
  );
};

/** What a description is, in a line, and what was left out of it — folded when there is something. */
export const SpecLine = ({ spec }: { spec: ApiSpecSummary }) => {
  const t = useTranslations("connections");
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-sm">
        {[spec.title, spec.version].filter(Boolean).join(" ")}
        <span className="text-muted-foreground">
          {" · "}
          {t("new.api.operations", { count: spec.operations })}
        </span>
      </span>
      {spec.warnings.length > 0 && (
        <details className="text-muted-foreground text-xs">
          <summary className="flex cursor-pointer items-center gap-1.5 select-none">
            <TriangleAlert className="size-3.5 text-amber-600 dark:text-amber-500" />
            {t("detail.specWarnings", { count: spec.warnings.length })}
          </summary>
          <ul className="mt-1.5 flex flex-col gap-1 pl-5">
            {spec.warnings.map((w) => (
              <li className="break-words" key={`${w.code}:${w.where ?? ""}`}>
                {t(`specWarnings.${w.code}`, { where: w.where ?? "" })}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};
