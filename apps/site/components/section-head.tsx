import { cn } from "@metobe/ui/lib/utils";

/** The heading of a section and the line under it; one look for every section of the page. */
export const SectionHead = ({
  id,
  title,
  accent,
  text,
  className,
}: {
  id: string;
  title: string;
  /** The heading's last words, set in the accent face. */
  accent?: string;
  text?: string;
  className?: string;
}) => (
  <div className={cn("max-w-2xl", className)}>
    <h2
      className="text-3xl leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
      id={id}
    >
      {title}
      {accent && (
        <>
          {" "}
          <span className="accent">{accent}</span>
        </>
      )}
    </h2>
    {text && (
      <p className="text-muted-foreground mt-4 text-lg leading-relaxed text-pretty">
        {text}
      </p>
    )}
  </div>
);
