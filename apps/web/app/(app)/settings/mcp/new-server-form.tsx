"use client";

import {
  apiAuthKinds,
  credentialModes,
  mcpAuthKinds,
} from "@metobe/contracts/catalog";
import type {
  ApiAuthKind,
  CatalogType,
  CredentialMode,
  McpAuthKind,
} from "@metobe/contracts/catalog";
import { Button } from "@metobe/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@metobe/ui/components/field";
import { Input } from "@metobe/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@metobe/ui/components/select";
import { Spinner } from "@metobe/ui/components/spinner";
import { Tabs, TabsList, TabsTrigger } from "@metobe/ui/components/tabs";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { KeyHelp } from "@/components/key-help";
import { SettingsHeader } from "@/components/settings/settings-shell";

import { create, createApi } from "./actions";
import { SpecLine, SpecPicker } from "./spec-picker";
import type { LoadedSpec } from "./spec-picker";

/** Whose credentials, once there are any: one account for everyone, or each user's own. */
const ModeField = ({
  mode,
  onChange,
}: {
  mode: CredentialMode;
  onChange: (mode: CredentialMode) => void;
}) => {
  const t = useTranslations("connections");
  return (
    <Field>
      <FieldLabel>{t("detail.mode")}</FieldLabel>
      <Select onValueChange={(v) => onChange(v as CredentialMode)} value={mode}>
        <SelectTrigger className="w-full md:w-72">
          <SelectValue>{t(`detail.modes.${mode}`)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {credentialModes.map((x) => (
            <SelectItem key={x} value={x}>
              {t(`detail.modes.${x}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>{t(`detail.modeHints.${mode}`)}</FieldDescription>
    </Field>
  );
};

// A new MCP server is its name, address and way to sign in; its page opens next — credentials, check, tools.
const McpForm = () => {
  const t = useTranslations("connections");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [auth, setAuth] = useState<McpAuthKind>("none");
  const [mode, setMode] = useState<CredentialMode>("shared");
  const [invalid, setInvalid] = useState(false);
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      setInvalid(false);
      const result = await create({ auth, credentialMode: mode, title, url });
      if (result.ok) {
        router.push(`/settings/mcp/${result.id}`);
      } else {
        setInvalid(true);
      }
    });
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) {
          submit();
        }
      }}
    >
      <Field>
        <FieldLabel htmlFor="mcp-name">{t("new.name")}</FieldLabel>
        <Input
          autoComplete="off"
          autoFocus
          id="mcp-name"
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("new.namePlaceholder")}
          readOnly={pending}
          value={title}
        />
      </Field>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor="mcp-url">{t("new.url")}</FieldLabel>
        <Input
          aria-invalid={invalid}
          autoComplete="off"
          className="font-mono"
          data-1p-ignore
          data-lpignore="true"
          id="mcp-url"
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/mcp"
          readOnly={pending}
          spellCheck={false}
          value={url}
        />
        {invalid ? (
          <FieldError>{t("new.invalid")}</FieldError>
        ) : (
          <FieldDescription>{t("new.urlHint")}</FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel>{t("new.auth")}</FieldLabel>
        <Select onValueChange={(v) => setAuth(v as McpAuthKind)} value={auth}>
          <SelectTrigger className="w-full md:w-72">
            <SelectValue>{t(`auth.${auth}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {mcpAuthKinds.map((x) => (
              <SelectItem key={x} value={x}>
                {t(`auth.${x}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {auth !== "none" && <ModeField mode={mode} onChange={setMode} />}
      <Button
        aria-disabled={pending}
        className="w-fit"
        disabled={!title.trim() || !url.trim()}
        type="submit"
      >
        {pending && <Spinner />}
        {t("new.create")}
      </Button>
    </form>
  );
};

/**
 * A new API: its description first — by link or as a file — then what it suggests, to change if need be: the name,
 * the base address and the way to sign in. Its page opens next — the key, the check, the operations.
 */
const ApiForm = () => {
  const t = useTranslations("connections");
  const router = useRouter();
  const [loaded, setLoaded] = useState<LoadedSpec | null>(null);
  const [lastUrl, setLastUrl] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [auth, setAuth] = useState<ApiAuthKind>("none");
  const [mode, setMode] = useState<CredentialMode>("shared");
  const [invalid, setInvalid] = useState(false);
  const [pending, start] = useTransition();
  if (!loaded) {
    return (
      <SpecPicker
        autoFocus
        initialUrl={lastUrl}
        onLoaded={(next) => {
          setLoaded(next);
          setLastUrl(next.specUrl ?? "");
          setTitle(next.spec.title);
          setUrl(next.spec.servers[0] ?? "");
          setAuth(next.spec.auth?.auth ?? "none");
          setInvalid(false);
        }}
      />
    );
  }
  const { spec, specUrl } = loaded;
  const submit = () =>
    start(async () => {
      setInvalid(false);
      const result = await createApi({
        auth,
        credentialMode: mode,
        specId: spec.id,
        specUrl,
        title,
        url,
      });
      if (result.ok) {
        router.push(`/settings/mcp/${result.id}`);
      } else {
        setInvalid(true);
      }
    });
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) {
          submit();
        }
      }}
    >
      <Field>
        <FieldLabel>{t("new.api.spec")}</FieldLabel>
        <div className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5">
          <SpecLine spec={spec} />
          <Button
            className="shrink-0"
            disabled={pending}
            onClick={() => setLoaded(null)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("new.api.change")}
          </Button>
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="api-name">{t("new.name")}</FieldLabel>
        <Input
          autoComplete="off"
          id="api-name"
          onChange={(e) => setTitle(e.target.value)}
          readOnly={pending}
          value={title}
        />
      </Field>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor="api-url">{t("new.api.url")}</FieldLabel>
        <Input
          aria-invalid={invalid}
          autoComplete="off"
          autoFocus={!url}
          className="font-mono"
          data-1p-ignore
          data-lpignore="true"
          id="api-url"
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/v1"
          readOnly={pending}
          spellCheck={false}
          value={url}
        />
        {invalid ? (
          <FieldError>{t("new.api.invalid")}</FieldError>
        ) : (
          <FieldDescription>{t("new.api.urlHint")}</FieldDescription>
        )}
      </Field>
      <Field>
        <FieldLabel>{t("new.auth")}</FieldLabel>
        <Select onValueChange={(v) => setAuth(v as ApiAuthKind)} value={auth}>
          <SelectTrigger className="w-full md:w-72">
            <SelectValue>{t(`auth.${auth}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {apiAuthKinds.map((x) => (
              <SelectItem key={x} value={x}>
                {t(`auth.${x}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {spec.auth && auth === spec.auth.auth && (
          <FieldDescription>{t("new.api.authHint")}</FieldDescription>
        )}
        {auth !== "none" && (
          <KeyHelp
            help={spec.auth?.help}
            more={t("new.api.helpMore")}
            url={spec.auth?.helpUrl}
          />
        )}
      </Field>
      {auth !== "none" && <ModeField mode={mode} onChange={setMode} />}
      <Button
        aria-disabled={pending}
        className="w-fit"
        disabled={!title.trim() || !url.trim()}
        type="submit"
      >
        {pending && <Spinner />}
        {t("new.create")}
      </Button>
    </form>
  );
};

/** A new server of the catalog: an MCP server, or an API by its OpenAPI description. */
export const NewServerForm = () => {
  const t = useTranslations("connections");
  const [type, setType] = useState<CatalogType>("mcp");
  return (
    <>
      <SettingsHeader description={t("meta")} title={t("new.title")} />
      <div className="flex max-w-xl flex-col gap-5">
        <Tabs onValueChange={(v) => setType(v as CatalogType)} value={type}>
          <TabsList>
            <TabsTrigger value="mcp">{t("new.types.mcp")}</TabsTrigger>
            <TabsTrigger value="http_api">
              {t("new.types.http_api")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {type === "mcp" ? <McpForm /> : <ApiForm />}
      </div>
    </>
  );
};
