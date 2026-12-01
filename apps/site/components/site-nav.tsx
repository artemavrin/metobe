import { NAV } from "@/content/site";

/** The page's own sections; plain anchors, so a link never waits for script. */
export const SiteNav = ({ className }: { className?: string }) => (
  <nav aria-label="Разделы страницы" className={className}>
    <ul className="flex items-center gap-1">
      {NAV.map((item) => (
        <li key={item.href}>
          <a
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-md px-2.5 py-1.5 text-sm transition-colors duration-150 outline-none focus-visible:ring-3"
            href={item.href}
          >
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  </nav>
);
