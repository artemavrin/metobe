import Link from "next/link";

import { BrandMark } from "@/components/brand-mark";
import { CONTACT_EMAIL } from "@/content/site";

const LINK =
  "hover:text-foreground focus-visible:ring-ring/50 rounded-sm transition-colors duration-150 outline-none focus-visible:ring-3";

export const SiteFooter = () => (
  <footer className="overflow-hidden border-t">
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-2.5 text-sm">
        <BrandMark className="size-6 rounded-md text-[10px]" />
        <span className="font-semibold tracking-tight">Metobe</span>
        <span className="text-muted-foreground">
          © {new Date().getFullYear()} ООО «КАМИН»
        </span>
      </div>
      <nav aria-label="Документы и контакты">
        <ul className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <li>
            <Link className={LINK} href="/policy">
              Политика обработки персональных данных
            </Link>
          </li>
          <li>
            <Link className={LINK} href="/consent">
              Согласие на обработку данных
            </Link>
          </li>
          <li>
            {/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- another zone of the domain (the cloud app): <Link> would prefetch and soft-navigate to a page this app does not have */}
            <a className={LINK} href="/login">
              Войти
            </a>
          </li>
          <li>
            <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </li>
        </ul>
      </nav>
    </div>
    <div aria-hidden className="wordmark">
      metobe
    </div>
  </footer>
);
