import { useTranslations } from "next-intl";

// A plain link in a new tab: the landing serves these pages behind the proxy, not this app's router, and the step's
// typed fields stay as they are.
const LegalLink = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) => (
  <a
    className="hover:text-foreground underline underline-offset-2"
    href={href}
    rel="noreferrer"
    target="_blank"
  >
    {children}
  </a>
);

const policy = (chunks: React.ReactNode) => (
  <LegalLink href="/policy">{chunks}</LegalLink>
);
const consent = (chunks: React.ReactNode) => (
  <LegalLink href="/consent">{chunks}</LegalLink>
);

/** Under the main button of a sign-in step, in the cloud only: the operator's personal-data policy and consent. */
export const LegalNote = () => {
  const t = useTranslations("login");
  return (
    <p className="text-muted-foreground text-xs leading-relaxed text-pretty">
      {t.rich("legal", { consent, policy })}
    </p>
  );
};
