"use client";

import type { ApiSpecSummary } from "@metobe/contracts/api-specs";
import {
  CATALOG_INSTRUCTIONS_MAX,
  authKindsOf,
  catalogAccessModes,
  credentialModes,
  mcpTransports,
  toolApprovals,
} from "@metobe/contracts/catalog";
import type { ToolApproval } from "@metobe/contracts/catalog";
import type { CatalogCredentials, CatalogItem } from "@metobe/core/catalog";
import { Button } from "@metobe/ui/components/button";
import { Checkbox } from "@metobe/ui/components/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@metobe/ui/components/dialog";
import { Input } from "@metobe/ui/components/input";
import { InputGroup } from "@metobe/ui/components/input-group";
import { SecretInput } from "@metobe/ui/components/secret-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@metobe/ui/components/select";
import { Spinner } from "@metobe/ui/components/spinner";
import { Switch } from "@metobe/ui/components/switch";
import { Textarea } from "@metobe/ui/components/textarea";
import { cn } from "@metobe/ui/lib/utils";
import { LogIn, LogOut, RefreshCw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { KeyHelp } from "@/components/key-help";
import {
  OAuthWindowDialog,
  useOAuthWindow,
} from "@/components/mcp/oauth-window";
import { EditRow } from "@/components/settings/edit-row";
import { Row, Rows, Section } from "@/components/settings/rows";

import {
  check,
  remove,
  rename,
  replaceSpec,
  setDescription,
  setInstructions,
  setAccess,
  setApprovals,
  setLogo,
  setEnabled,
  setMode,
  setServer,
  signOut,
  setToken,
} from "./actions";
import { SpecLine, SpecPicker } from "./spec-picker";

const NO_AUTOFILL = {
  autoComplete: "off",
  "data-1p-ignore": true,
  "data-lpignore": "true",
  spellCheck: false,
} as const;

type PillState = "ok" | "auth" | "error" | "unchecked" | "checking";

const DOT: Record<PillState, string> = {
  auth: "bg-amber-500",
  checking: "bg-muted-foreground animate-pulse",
  error: "bg-destructive",
  ok: "bg-emerald-500",
  unchecked: "bg-muted-foreground/40",
};

/** «Не задан»: no value saved yet. */
const NotSet = () => {
  const t = useTranslations("connections.detail");
  return (
    <span className="text-muted-foreground font-sans text-sm">
      {t("notSet")}
    </span>
  );
};

const NAMED = {
  header: {
    invalid: "headerNameInvalid",
    label: "header",
    missing: "headerNameMissing",
    name: "headerName",
    placeholder: "X-API-Key",
    value: "headerValue",
  },
  query: {
    invalid: "queryNameInvalid",
    label: "query",
    missing: "queryNameMissing",
    name: "queryName",
    placeholder: "api_key",
    value: "queryValue",
  },
} as const;

/**
 * A key under a name — a header's or a query parameter's. The name belongs to the server; its value is the account —
 * here only the one for everyone.
 */
const NamedKeyRow = ({
  item,
  credentials,
  onSaved,
  place,
}: {
  item: CatalogItem;
  credentials: CatalogCredentials;
  onSaved: () => void;
  place: keyof typeof NAMED;
}) => {
  const t = useTranslations("connections.detail");
  const words = NAMED[place];
  const current = item.config[words.name];
  const [name, setName] = useState(current ?? "");
  const [secret, setSecret] = useState("");
  const shared = item.credentialMode === "shared";
  return (
    <EditRow
      editor={
        <>
          <Input
            {...NO_AUTOFILL}
            aria-label={t(words.name)}
            autoFocus
            className="w-full font-mono sm:w-48"
            onChange={(e) => setName(e.target.value)}
            placeholder={words.placeholder}
            value={name}
          />
          {shared && (
            <InputGroup className="w-full sm:w-56">
              <SecretInput
                aria-label={t(words.value)}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={
                  credentials.saved ? t("secretKeep") : t(words.value)
                }
                value={secret}
              />
            </InputGroup>
          )}
        </>
      }
      label={t(words.label)}
      onSave={async () => {
        const next = name.trim();
        if (!next) {
          return t(words.missing);
        }
        if (shared && !secret.trim() && !credentials.saved) {
          return t("valueMissing");
        }
        if (next !== current) {
          const renamed = await setServer(
            item.id,
            place === "header" ? { headerName: next } : { queryName: next }
          );
          if (!renamed.ok) {
            return t(words.invalid);
          }
        }
        if (shared && secret.trim()) {
          await setToken(item.id, secret);
          setSecret("");
        }
        onSaved();
        return null;
      }}
      value={
        <span className="font-mono text-sm">
          {current}
          {shared && (
            <>
              {" · "}
              {credentials.hint ?? <NotSet />}
            </>
          )}
        </span>
      }
    />
  );
};

/** A key in the address: a webhook's address as the service shows it may be pasted whole — only its part after the base is kept. */
const PathKeyRow = ({
  item,
  credentials,
  onSaved,
}: {
  item: CatalogItem;
  credentials: CatalogCredentials;
  onSaved: () => void;
}) => {
  const t = useTranslations("connections.detail");
  const [secret, setSecret] = useState("");
  return (
    <EditRow
      editor={
        <InputGroup className="w-full">
          <SecretInput
            aria-label={t("pathKey")}
            autoFocus
            onChange={(e) => setSecret(e.target.value)}
            placeholder={
              credentials.saved ? t("secretKeep") : `${item.config.url}/…`
            }
            value={secret}
          />
        </InputGroup>
      }
      hint={t("pathHint", { base: item.config.url })}
      label={t("pathKey")}
      onSave={async () => {
        if (!secret.trim()) {
          return credentials.saved ? null : t("valueMissing");
        }
        const saved = await setToken(item.id, secret);
        if (!saved.ok) {
          return t("pathInvalid", { base: item.config.url });
        }
        setSecret("");
        onSaved();
        return null;
      }}
      value={
        credentials.hint ? (
          <span className="font-mono text-sm">{credentials.hint}</span>
        ) : (
          <NotSet />
        )
      }
    />
  );
};

/**
 * The credentials' rows: the one account for everyone — its token, header, parameter, key in the address or login —
 * and a header's or parameter's name, which is the server's own even when each user enters their value.
 */
const CredentialRows = ({
  item,
  credentials,
  onSaved,
}: {
  item: CatalogItem;
  credentials: CatalogCredentials;
  /** After a save: the server is checked with what was saved. */
  onSaved: () => void;
}) => {
  const t = useTranslations("connections.detail");
  const [username, setUsername] = useState(credentials.username);
  const [secret, setSecret] = useState("");
  const { auth } = item.config;
  const shared = item.credentialMode === "shared";
  return (
    <>
      {auth === "bearer" && shared && (
        <EditRow
          editor={
            <InputGroup className="w-full">
              <SecretInput
                aria-label={t("token")}
                autoFocus
                onChange={(e) => setSecret(e.target.value)}
                placeholder={credentials.saved ? t("secretKeep") : undefined}
                value={secret}
              />
            </InputGroup>
          }
          label={t("token")}
          onSave={async () => {
            if (!secret.trim()) {
              return credentials.saved ? null : t("tokenMissing");
            }
            await setToken(item.id, secret);
            setSecret("");
            onSaved();
            return null;
          }}
          value={
            credentials.hint ? (
              <span className="font-mono text-sm">{credentials.hint}</span>
            ) : (
              <NotSet />
            )
          }
        />
      )}
      {(auth === "header" || auth === "query") && (
        <NamedKeyRow
          credentials={credentials}
          item={item}
          onSaved={onSaved}
          place={auth}
        />
      )}
      {auth === "path" && shared && (
        <PathKeyRow credentials={credentials} item={item} onSaved={onSaved} />
      )}
      {auth === "basic" && shared && (
        <EditRow
          editor={
            <>
              <Input
                {...NO_AUTOFILL}
                aria-label={t("username")}
                autoFocus
                className="w-full font-mono sm:w-48"
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("username")}
                value={username}
              />
              <InputGroup className="w-full sm:w-56">
                <SecretInput
                  aria-label={t("password")}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={
                    credentials.saved ? t("secretKeep") : t("password")
                  }
                  value={secret}
                />
              </InputGroup>
            </>
          }
          label={t("login")}
          onSave={async () => {
            if (!username.trim()) {
              return t("usernameMissing");
            }
            if (!secret.trim() && !credentials.saved) {
              return t("passwordMissing");
            }
            const saved = await setToken(item.id, secret, username);
            if (!saved.ok) {
              return t("usernameInvalid");
            }
            setSecret("");
            onSaved();
            return null;
          }}
          value={
            credentials.saved ? (
              // A password shows only that it is saved — like a proxy's.
              <span className="font-mono text-sm">
                {credentials.username} · ••••••
              </span>
            ) : (
              <NotSet />
            )
          }
        />
      )}
    </>
  );
};

/** How to get the key, in the words of the API's description: for every way to sign in that takes a key, whoever enters it. */
const KeyHelpRow = ({ config }: { config: CatalogItem["config"] }) => {
  const t = useTranslations("connections.detail");
  if (config.auth === "none" || config.auth === "oauth") {
    return null;
  }
  if (!(config.help || config.helpUrl)) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <span className="font-medium">{t("keyHelp")}</span>
      <KeyHelp help={config.help} more={t("helpMore")} url={config.helpUrl} />
    </div>
  );
};

/**
 * How the server signs in and whose credentials: the one account for everyone is set here — its token, header,
 * login or OAuth sign-in; with each user's own there is nothing to enter here but a header's name.
 */
const AccessSection = ({
  item,
  credentials,
  oauthFailed,
  checking,
  onCheck,
}: {
  item: CatalogItem;
  credentials: CatalogCredentials;
  oauthFailed: boolean;
  checking: boolean;
  onCheck: (signIn?: boolean) => void;
}) => {
  const t = useTranslations("connections.detail");
  const ta = useTranslations("connections.auth");
  const [, startChange] = useTransition();
  const { auth } = item.config;
  // Only the one account for everyone is set here; each user's own is theirs, entered where they connect.
  const shared = item.credentialMode === "shared";
  const runCheck = onCheck;
  return (
    <Section title={t("authSection")}>
      <Rows>
        <Row label={t("authKind")}>
          <Select
            onValueChange={(v) =>
              startChange(async () => {
                await setServer(item.id, {
                  auth: String(v),
                  ...(v === "header" && !item.config.headerName
                    ? { headerName: "X-API-Key" }
                    : {}),
                  ...(v === "query" && !item.config.queryName
                    ? { queryName: "api_key" }
                    : {}),
                });
              })
            }
            value={auth}
          >
            <SelectTrigger className="w-full md:w-48">
              <SelectValue>{ta(auth)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {authKindsOf(item.type).map((x) => (
                <SelectItem key={x} value={x}>
                  {ta(x)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        {/* Whose credentials comes after how the server signs in: without auth there are none to own. */}
        {auth !== "none" && (
          <Row hint={t(`modeHints.${item.credentialMode}`)} label={t("mode")}>
            <Select
              onValueChange={(v) =>
                startChange(() => setMode(item.id, String(v)))
              }
              value={item.credentialMode}
            >
              <SelectTrigger className="w-full md:w-64">
                <SelectValue>{t(`modes.${item.credentialMode}`)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {credentialModes.map((x) => (
                  <SelectItem key={x} value={x}>
                    {t(`modes.${x}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        )}
        {/* Keyed by method and mode: the drafts start again from what is saved when either changes. */}
        <CredentialRows
          credentials={credentials}
          item={item}
          key={`${auth}:${item.credentialMode}`}
          onSaved={() => runCheck()}
        />
        <KeyHelpRow config={item.config} />
        {auth === "oauth" && shared && (
          <Row
            hint={oauthFailed ? t("oauthFailed") : t("oauthHint")}
            label={t("oauth")}
          >
            {item.health?.state === "ok" ? (
              <div className="flex items-center gap-3">
                <span className="text-sm">{t("signedIn")}</span>
                <Button
                  onClick={() => startChange(() => signOut(item.id))}
                  size="sm"
                  variant="outline"
                >
                  <LogOut />
                  {t("signOut")}
                </Button>
              </div>
            ) : (
              <Button
                disabled={checking}
                onClick={() => runCheck(true)}
                size="sm"
                variant="outline"
              >
                <LogIn />
                {t("signIn")}
              </Button>
            )}
          </Row>
        )}
      </Rows>
    </Section>
  );
};

const TOOLS_PAGE = 20;

/**
 * The tools the server gave at the last check, each with its policy: auto, ask first, or never. A server may have
 * dozens: a search narrows them, one choice sets every found tool at once, and they come twenty at a time.
 */
const ToolsSection = ({ item }: { item: CatalogItem }) => {
  const t = useTranslations("connections.detail");
  const [, startChange] = useTransition();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(TOOLS_PAGE);
  const [policy, setOptimisticPolicy] = useOptimistic(
    item.approvalPolicy,
    (current, change: Record<string, ToolApproval>) => ({
      ...current,
      ...change,
    })
  );
  const q = query.trim().toLowerCase();
  const found = q
    ? item.tools.filter((tool) =>
        [tool.name, tool.title, tool.description].some((x) =>
          x?.toLowerCase().includes(q)
        )
      )
    : item.tools;
  const apply = (names: string[], approval: ToolApproval) =>
    startChange(async () => {
      setOptimisticPolicy(Object.fromEntries(names.map((n) => [n, approval])));
      await setApprovals(item.id, names, approval);
    });
  return (
    <Section
      meta={item.tools.length > 0 ? item.tools.length : undefined}
      title={item.type === "http_api" ? t("operations") : t("tools")}
    >
      {item.tools.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("toolsEmpty")}</p>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">{t("toolsHint")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              {...NO_AUTOFILL}
              aria-label={t("toolsSearch")}
              className="w-full md:w-72"
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(TOOLS_PAGE);
              }}
              placeholder={t("toolsSearch")}
              value={query}
            />
            {found.length > 0 && (
              <Select
                onValueChange={(v: ToolApproval | null) => {
                  if (v) {
                    apply(
                      found.map((x) => x.name),
                      v
                    );
                  }
                }}
                value={null}
              >
                <SelectTrigger className="w-full md:w-56">
                  <SelectValue>
                    {t("toolsBulk", { count: found.length })}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {toolApprovals.map((x) => (
                    <SelectItem key={x} value={x}>
                      {t(`approvals.${x}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {found.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("toolsNone")}</p>
          ) : (
            <Rows>
              {found.slice(0, shown).map((tool) => {
                const approval = policy[tool.name] ?? "auto";
                const tags = [
                  tool.readOnly ? t("readOnly") : null,
                  tool.destructive ? t("destructive") : null,
                ].filter(Boolean);
                return (
                  <Row
                    hint={[tool.description, tags.join(", ")]
                      .filter(Boolean)
                      .join(" · ")}
                    key={tool.name}
                    label={tool.title ?? tool.name}
                  >
                    <Select
                      onValueChange={(v) =>
                        apply([tool.name], v as ToolApproval)
                      }
                      value={approval}
                    >
                      <SelectTrigger className="w-full md:w-36">
                        <SelectValue>{t(`approvals.${approval}`)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {toolApprovals.map((x) => (
                          <SelectItem key={x} value={x}>
                            {t(`approvals.${x}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Row>
                );
              })}
            </Rows>
          )}
          {found.length > shown && (
            <Button
              className="w-fit"
              onClick={() => setShown((n) => n + TOOLS_PAGE)}
              size="sm"
              variant="outline"
            >
              {t("toolsMore", {
                count: Math.min(TOOLS_PAGE, found.length - shown),
              })}
            </Button>
          )}
        </>
      )}
    </Section>
  );
};

/** Who gets the server's tools in chat: everyone, or the users picked — with a search when there are many. */
const UsersSection = ({
  item,
  picked,
  users,
}: {
  item: CatalogItem;
  picked: string[];
  users: { id: string; name: string; email: string }[];
}) => {
  const t = useTranslations("connections.detail");
  const [, startChange] = useTransition();
  const [query, setQuery] = useState("");
  const [state, setOptimisticState] = useOptimistic({
    access: item.access,
    picked: new Set(picked),
  });
  const save = (access: string, next: Set<string>) =>
    startChange(async () => {
      setOptimisticState({
        access: access as typeof item.access,
        picked: next,
      });
      await setAccess(item.id, access, [...next]);
    });
  const q = query.trim().toLowerCase();
  const found = q
    ? users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q))
    : users;
  return (
    <Section title={t("access")}>
      <Rows>
        <Row
          hint={t(`accessHints.${state.access}`, {
            count: state.picked.size,
            total: users.length,
          })}
          label={t("accessMode")}
        >
          <Select
            onValueChange={(v) => save(String(v), state.picked)}
            value={state.access}
          >
            <SelectTrigger className="w-full md:w-64">
              <SelectValue>{t(`accessModes.${state.access}`)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {catalogAccessModes.map((x) => (
                <SelectItem key={x} value={x}>
                  {t(`accessModes.${x}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      </Rows>
      {state.access === "selected" && (
        <>
          {users.length > 8 && (
            <Input
              {...NO_AUTOFILL}
              aria-label={t("usersSearch")}
              className="w-full md:w-72"
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("usersSearch")}
              value={query}
            />
          )}
          <Rows>
            {found.map((u) => (
              <label
                className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2"
                htmlFor={`access-${u.id}`}
                key={u.id}
              >
                <Checkbox
                  checked={state.picked.has(u.id)}
                  id={`access-${u.id}`}
                  onCheckedChange={(on) => {
                    const next = new Set(state.picked);
                    if (on) {
                      next.add(u.id);
                    } else {
                      next.delete(u.id);
                    }
                    save("selected", next);
                  }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{u.name}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {u.email}
                  </span>
                </span>
              </label>
            ))}
          </Rows>
        </>
      )}
    </Section>
  );
};

/** Fits a picture into a small square (its middle), as a data URL: what the catalog keeps, no file storage yet. */
const toLogo = async (file: File) => {
  const image = await createImageBitmap(file);
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const side = Math.min(image.width, image.height);
  canvas
    .getContext("2d")
    ?.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size
    );
  image.close();
  return canvas.toDataURL("image/webp", 0.9);
};

/** The server's picture: its letter until one is chosen; a click picks an image, the cross takes it away. */
const LogoPicker = ({ item }: { item: CatalogItem }) => {
  const t = useTranslations("connections.detail");
  const [, startChange] = useTransition();
  const [logo, setOptimisticLogo] = useOptimistic(item.logo);
  return (
    <div className="group/logo relative shrink-0">
      <label className="block cursor-pointer" title={t("logoUpload")}>
        <BrandLogo label={item.title} logo={logo ?? undefined} size={48} />
        <input
          accept="image/png,image/jpeg,image/webp"
          aria-label={t("logoUpload")}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              startChange(async () => {
                const next = await toLogo(file);
                setOptimisticLogo(next);
                await setLogo(item.id, next);
              });
            }
          }}
          type="file"
        />
      </label>
      {logo && (
        <button
          aria-label={t("logoRemove")}
          className="bg-background text-muted-foreground hover:text-foreground absolute -top-1.5 -right-1.5 hidden size-5 place-items-center rounded-full border group-hover/logo:grid"
          onClick={() =>
            startChange(async () => {
              setOptimisticLogo(null);
              await setLogo(item.id, null);
            })
          }
          type="button"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );
};

/**
 * An API's description: what it is and where it came from — refreshed by its link, or replaced by another link or a
 * file. The admin's choices stay with the operations of the same names; new ones come turned off.
 */
const SpecRow = ({
  item,
  spec,
}: {
  item: CatalogItem;
  /** Null for an MCP server: it has no description. */
  spec: ApiSpecSummary | null;
}) => {
  const t = useTranslations("connections.detail");
  const te = useTranslations("connections.specErrors");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const { specUrl } = item.config;
  if (!spec) {
    return null;
  }
  const take = (next: Parameters<typeof replaceSpec>[1]) =>
    start(async () => {
      setError(null);
      const result = await replaceSpec(item.id, next);
      if (result.ok) {
        setOpen(false);
      } else {
        setError(te(result.error));
      }
    });
  return (
    <Row hint={error ?? t("specHint")} label={t("spec")}>
      <div className="flex w-full min-w-0 flex-col gap-2 md:w-96">
        <SpecLine spec={spec} />
        <span
          className="text-muted-foreground truncate font-mono text-xs"
          title={specUrl}
        >
          {specUrl ?? t("specFile")}
        </span>
        <div className="flex flex-wrap gap-2">
          {specUrl && (
            <Button
              disabled={pending}
              onClick={() => take("refresh")}
              size="sm"
              variant="outline"
            >
              {pending ? <Spinner /> : <RefreshCw />}
              {t("specRefresh")}
            </Button>
          )}
          <Dialog onOpenChange={setOpen} open={open}>
            <DialogTrigger
              render={<Button disabled={pending} size="sm" variant="outline" />}
            >
              {t("specReplace")}
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{t("specReplaceTitle")}</DialogTitle>
                <DialogDescription>{t("specReplaceText")}</DialogDescription>
              </DialogHeader>
              <SpecPicker
                initialUrl={specUrl ?? ""}
                onLoaded={(loaded) =>
                  take({ specId: loaded.spec.id, specUrl: loaded.specUrl })
                }
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </Row>
  );
};

/** The server's address; an API's is its base, every method goes under it. One the server does not take goes back. */
const UrlRow = ({ item }: { item: CatalogItem }) => {
  const t = useTranslations("connections.detail");
  const api = item.type === "http_api";
  const [url, setUrl] = useState(item.config.url);
  const [, startChange] = useTransition();
  return (
    <Row
      hint={api ? t("apiUrlHint") : undefined}
      label={api ? t("apiUrl") : t("url")}
    >
      <Input
        {...NO_AUTOFILL}
        className="w-full font-mono md:w-96"
        onBlur={() => {
          if (url.trim() !== item.config.url) {
            startChange(async () => {
              const result = await setServer(item.id, {
                url: url.trim(),
              });
              if (!result.ok) {
                setUrl(item.config.url);
              }
            });
          }
        }}
        onChange={(e) => setUrl(e.target.value)}
        value={url}
      />
    </Row>
  );
};

/** How an MCP server is spoken to: Streamable HTTP or SSE. An API has nothing to choose. */
const TransportRow = ({ item }: { item: CatalogItem }) => {
  const t = useTranslations("connections.detail");
  const [, startChange] = useTransition();
  if (item.type !== "mcp") {
    return null;
  }
  return (
    <Row hint={t("transportHint")} label={t("transport")}>
      <Select
        onValueChange={(v) =>
          startChange(async () => {
            await setServer(item.id, { transport: String(v) });
          })
        }
        value={item.config.transport ?? "http"}
      >
        <SelectTrigger className="w-full md:w-48">
          <SelectValue>
            {item.config.transport === "sse" ? "SSE" : "Streamable HTTP"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {mcpTransports.map((x) => (
            <SelectItem key={x} value={x}>
              {x === "http" ? "Streamable HTTP" : "SSE"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Row>
  );
};

/**
 * One MCP server or API of the catalog (M4, ARCH §17.8): its state and check up top, then the server, who signs in
 * and how, and its tools — an MCP server's from the last check, an API's from its description — each with its policy:
 * the model calls it, asks first, or never sees it.
 */
export const ServerDetail = ({
  item,
  credentials,
  oauthFailed,
  picked,
  spec,
  users,
}: {
  item: CatalogItem;
  credentials: CatalogCredentials;
  oauthFailed: boolean;
  picked: string[];
  /** An API's description; null for an MCP server. */
  spec: ApiSpecSummary | null;
  users: { id: string; name: string; email: string }[];
}) => {
  const t = useTranslations("connections.detail");
  const tt = useTranslations("connections.status");
  const router = useRouter();
  const [name, setName] = useState(item.title);
  const [about, setAbout] = useState(item.description ?? "");
  const [howTo, setHowTo] = useState(item.instructions ?? "");
  const [checking, startCheck] = useTransition();
  const [, startChange] = useTransition();
  const [removing, startRemove] = useTransition();
  const [enabled, setOptimisticEnabled] = useOptimistic(item.enabled);
  const state: PillState = checking
    ? "checking"
    : (item.health?.state ?? "unchecked");

  // A check only checks; signing in opens the provider's page in its own window, from the click itself.
  const oauth = useOAuthWindow({ onDone: () => router.refresh() });
  const runCheck = (signIn = false) => {
    if (signIn) {
      oauth.start(item, async (returnTo) => {
        const result = await check(item.id, returnTo);
        if (result.state === "ok") {
          return { state: "ok" };
        }
        return result.authorizationUrl
          ? { state: "signIn", url: result.authorizationUrl }
          : { state: "error" };
      });
      return;
    }
    startCheck(async () => {
      await check(item.id);
    });
  };

  const saveName = () => {
    const next = name.trim();
    if (!next) {
      setName(item.title);
    } else if (next !== item.title) {
      startChange(() => rename(item.id, next));
    }
  };

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <LogoPicker item={item} />
          <div className="flex min-w-0 flex-col gap-1">
            <Input
              {...NO_AUTOFILL}
              aria-label={t("name")}
              className="hover:border-input h-8 border-transparent bg-transparent px-1.5 text-xl font-semibold shadow-none md:text-xl dark:bg-transparent"
              onBlur={saveName}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              value={name}
            />
            <div className="text-muted-foreground flex flex-wrap items-center gap-2 px-1.5 text-sm">
              {/* Turned off says so, whatever the last check found: it gives the chat nothing. */}
              <span
                className={cn(
                  "size-2 rounded-full",
                  enabled ? DOT[state] : DOT.unchecked
                )}
              />
              {!enabled && tt("off")}
              {enabled &&
                (state === "auth" && item.config.auth !== "oauth"
                  ? t("pill.refused")
                  : t(`pill.${state}`))}
              {enabled && state === "ok" && (
                <span>· {tt("ok", { count: item.tools.length })}</span>
              )}
              {enabled && state === "error" && item.health?.error && (
                <span className="max-w-md truncate" title={item.health.error}>
                  · {item.health.error}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label
            className="flex items-center gap-2 text-sm"
            title={t("enabledHint")}
          >
            {t("enabled")}
            <Switch
              checked={enabled}
              onCheckedChange={(on) =>
                startChange(async () => {
                  setOptimisticEnabled(on);
                  await setEnabled(item.id, on);
                })
              }
            />
          </label>
          <Button
            disabled={checking}
            onClick={() => runCheck()}
            size="sm"
            variant="outline"
          >
            <RefreshCw className={cn(checking && "animate-spin")} />
            {t("check")}
          </Button>
        </div>
      </header>

      <Section title={t("server")}>
        <Rows>
          <UrlRow item={item} />
          <SpecRow item={item} spec={spec} />
          <Row hint={t("descriptionHint")} label={t("description")}>
            <Textarea
              aria-label={t("description")}
              className="max-h-40 min-h-16 w-full md:w-96"
              maxLength={500}
              onBlur={() => {
                if (about.trim() !== (item.description ?? "")) {
                  startChange(async () => {
                    await setDescription(item.id, about);
                  });
                }
              }}
              onChange={(e) => setAbout(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              value={about}
            />
          </Row>
          <Row hint={t("instructionsHint")} label={t("instructions")}>
            <Textarea
              aria-label={t("instructions")}
              className="max-h-64 min-h-20 w-full md:w-96"
              maxLength={CATALOG_INSTRUCTIONS_MAX}
              onBlur={() => {
                if (howTo.trim() !== (item.instructions ?? "")) {
                  startChange(async () => {
                    await setInstructions(item.id, howTo);
                  });
                }
              }}
              onChange={(e) => setHowTo(e.target.value)}
              placeholder={t("instructionsPlaceholder")}
              value={howTo}
            />
          </Row>
          <TransportRow item={item} />
          <Row hint={t("prefixHint")} label={t("prefix")}>
            <code className="text-muted-foreground font-mono text-sm">
              {item.key}_…
            </code>
          </Row>
        </Rows>
      </Section>

      <AccessSection
        checking={checking}
        credentials={credentials}
        item={item}
        oauthFailed={oauthFailed}
        onCheck={runCheck}
      />
      <UsersSection item={item} picked={picked} users={users} />
      <ToolsSection item={item} />

      <Section title={t("remove.section")}>
        <Rows>
          <Row
            action={
              <Dialog>
                <DialogTrigger
                  render={<Button size="sm" variant="destructive" />}
                >
                  {t("remove.confirm")}
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>
                      {t("remove.title", { title: item.title })}
                    </DialogTitle>
                    <DialogDescription>{t("remove.text")}</DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" />}>
                      {t("remove.cancel")}
                    </DialogClose>
                    <Button
                      disabled={removing}
                      onClick={() =>
                        startRemove(async () => {
                          await remove(item.id);
                          router.push("/settings/mcp");
                        })
                      }
                      variant="destructive"
                    >
                      {removing && <Spinner />}
                      {t("remove.confirm")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            }
            hint={t("remove.hint")}
            label={t("remove.label")}
          />
        </Rows>
      </Section>
      <OAuthWindowDialog flow={oauth} />
    </>
  );
};
